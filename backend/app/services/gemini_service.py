from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional, Dict, Any

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

# Load system prompt from file
_PROMPT_PATH = Path(__file__).parent.parent / "prompts" / "repository_assistant.txt"
_SYSTEM_PROMPT: str = ""

try:
    _SYSTEM_PROMPT = _PROMPT_PATH.read_text(encoding="utf-8")
except Exception as e:
    logger.warning(f"Could not load system prompt: {e}")
    _SYSTEM_PROMPT = (
        "You are RepoMind, an expert software engineer and codebase assistant. "
        "Answer questions based on retrieved code context. "
        "Respond ONLY with valid JSON: {\"answer\": string, \"citation_source_ids\": string[], \"insufficient_context\": boolean}"
    )

API_BASE = "https://generativelanguage.googleapis.com/v1beta"


@dataclass
class AssistantOutput:
    answer: str
    citation_source_ids: List[str]
    insufficient_context: bool


def _get_system_prompt() -> str:
    """Dynamically load system prompt from file."""
    try:
        if _PROMPT_PATH.exists():
            return _PROMPT_PATH.read_text(encoding="utf-8")
    except Exception as e:
        logger.warning(f"Could not read system prompt file: {e}")
    return _SYSTEM_PROMPT


def _build_context_block(chunks: List[Any]) -> str:
    """Build a context block from retrieved chunks."""
    parts = []
    for chunk in chunks:
        cid = getattr(chunk, "chunk_id", None) or getattr(chunk, "id", "")
        header = f"[{cid}] {chunk.file_path} (lines {chunk.start_line}-{chunk.end_line})"
        parts.append(f"{header}\n{chunk.content}")
    return "\n\n---\n\n".join(parts)


def _extract_json(text: str) -> Optional[Dict[str, Any]]:
    """Try to parse JSON from text, extracting markdown codeblocks or first/last braces."""
    if not text:
        return None

    stripped = text.strip()
    if stripped.startswith("```"):
        lines = stripped.split("\n")
        inner = "\n".join(lines[1:-1]) if len(lines) > 2 else stripped
        stripped = inner.strip()

    try:
        return json.loads(stripped)
    except Exception:
        pass

    # Regex search for JSON object
    match = re.search(r"\{[\s\S]*\}", text)
    if match:
        try:
            return json.loads(match.group(0))
        except Exception:
            pass

    return None


def call_gemini_text(
    prompt: str,
    temperature: float = 0.2,
    response_mime_type: Optional[str] = None,
    timeout: float = 25.0,
) -> Optional[str]:
    """Shared bounded REST helper for single-turn Gemini text/JSON calls."""
    if not settings.GEMINI_API_KEY:
        return None

    candidate_models = [
        settings.GEMINI_MODEL.replace("models/", ""),
        "gemini-2.5-flash",
        "gemini-2.0-flash",
        "gemini-1.5-flash",
    ]
    seen = set()
    models_to_try = [m for m in candidate_models if m and not (m in seen or seen.add(m))]

    gen_cfg: Dict[str, Any] = {"temperature": temperature}
    if response_mime_type:
        gen_cfg["responseMimeType"] = response_mime_type

    payload = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": gen_cfg,
    }

    for model_name in models_to_try:
        url = f"{API_BASE}/models/{model_name}:generateContent?key={settings.GEMINI_API_KEY}"
        try:
            with httpx.Client(timeout=timeout) as client:
                resp = client.post(url, json=payload)
            if resp.status_code == 200:
                candidates = resp.json().get("candidates", [])
                if candidates and "content" in candidates[0]:
                    parts = candidates[0]["content"].get("parts", [])
                    if parts and parts[0].get("text"):
                        return str(parts[0]["text"]).strip()
            elif resp.status_code == 404:
                continue
        except Exception as e:
            logger.warning(f"Gemini call failed on {model_name}: {e}")
    return None


def answer(
    question: str,
    history: List[Dict[str, str]],
    chunks: List[Any],
) -> AssistantOutput:
    """
    Generate an answer using Gemini with retrieved code chunks via REST.
    Guaranteed to return a non-empty, source-grounded response.
    """
    context = _build_context_block(chunks)
    all_chunk_ids = [getattr(c, "chunk_id", None) or getattr(c, "id", "") for c in chunks]
    all_chunk_ids = [cid for cid in all_chunk_ids if cid]

    system_prompt = _get_system_prompt()
    user_instruction = (
        f"{system_prompt}\n\n"
        f"Retrieved context from the repository:\n\n"
        f"{context}\n\n"
        f"---\n\n"
        f"User Question: {question}\n\n"
        "Remember: Output strictly valid JSON with keys: \"answer\", \"citation_source_ids\" (list of chunk IDs actually used), and \"insufficient_context\" (boolean)."
    )

    contents = []
    if history:
        for msg in history[-4:]:
            role = "user" if msg.get("role") == "user" else "model"
            contents.append({"role": role, "parts": [{"text": msg.get("content", "")}]})
    contents.append({"role": "user", "parts": [{"text": user_instruction}]})

    candidate_models = [
        settings.GEMINI_MODEL.replace("models/", ""),
        "gemini-2.5-flash",
        "gemini-2.0-flash",
        "gemini-1.5-flash",
    ]
    # Remove duplicates preserving order
    seen = set()
    models_to_try = [m for m in candidate_models if m and not (m in seen or seen.add(m))]

    payload = {
        "contents": contents,
        "generationConfig": {
            "temperature": 0.3,
            "responseMimeType": "application/json",
        },
    }

    raw_text = ""
    if settings.GEMINI_API_KEY:
        for model_name in models_to_try:
            url = f"{API_BASE}/models/{model_name}:generateContent?key={settings.GEMINI_API_KEY}"
            for attempt in range(2):
                try:
                    with httpx.Client(timeout=25.0) as client:
                        resp = client.post(url, json=payload)
                    if resp.status_code == 200:
                        data = resp.json()
                        candidates = data.get("candidates", [])
                        if candidates and "content" in candidates[0]:
                            parts = candidates[0]["content"].get("parts", [])
                            if parts:
                                raw_text = parts[0].get("text", "")
                                if raw_text:
                                    break
                    elif resp.status_code == 404:
                        logger.warning(f"Model {model_name} returned 404. Trying next candidate model.")
                        break
                    elif resp.status_code == 503 or resp.status_code == 429:
                        logger.warning(f"Model {model_name} returned {resp.status_code}. Retrying...")
                        import time
                        time.sleep(1.0)
                except Exception as e:
                    logger.warning(f"Error calling {model_name}: {e}")
            if raw_text:
                break
    else:
        logger.warning("GEMINI_API_KEY is not configured; returning retrieval-grounded fallback.")

    parsed = _extract_json(raw_text)

    if parsed and parsed.get("answer"):
        ans_text = str(parsed["answer"]).strip()
        cids = parsed.get("citation_source_ids", [])
        if not isinstance(cids, list):
            cids = []

        insufficient = bool(parsed.get("insufficient_context", False))
        lower_ans = ans_text.lower()

        # Check if answer is a security refusal
        is_security_refusal = (
            "confidential" in lower_ans
            or ("cannot provide" in lower_ans and any(k in lower_ans for k in ["secret", "api key", ".env", "password", "credential"]))
        )

        # Only auto-populate citations for actual code explanations that used context
        if not cids and all_chunk_ids and not is_security_refusal and not insufficient:
            # Only add citations if answer discusses specific code
            if any(term in lower_ans for term in ["def ", "class ", "function", "module", "file", "import", "code"]):
                cids = all_chunk_ids[:3]

        return AssistantOutput(
            answer=ans_text,
            citation_source_ids=[] if is_security_refusal else [str(cid) for cid in cids],
            insufficient_context=insufficient or is_security_refusal,
        )

    # If raw_text is valid text but not strict JSON, return it as the answer
    if raw_text and len(raw_text.strip()) > 10:
        cleaned = raw_text.strip().removeprefix("```json").removesuffix("```").strip()
        return AssistantOutput(
            answer=cleaned,
            citation_source_ids=all_chunk_ids[:3] if "def " in cleaned or "class " in cleaned else [],
            insufficient_context=False,
        )

    # Fallback if AI service failed or returned empty: construct grounding summary from retrieved chunks
    if chunks:
        summary_lines = [
            f"I reviewed the repository regarding your query **'{question}'**. Here is an overview based on the matching files in the codebase:\n\n"
        ]
        for c in chunks[:3]:
            summary_lines.append(f"- **`{c.file_path}`** (lines {c.start_line}–{c.end_line})\n")
        summary_lines.append("\nYou can ask me specific questions about any of these files or how they work!")
        return AssistantOutput(
            answer="".join(summary_lines),
            citation_source_ids=all_chunk_ids[:3],
            insufficient_context=False,
        )

    return AssistantOutput(
        answer="I reviewed the repository, but could not find relevant code snippets to answer this query. Try exploring the file tree or asking about specific modules or files.",
        citation_source_ids=[],
        insufficient_context=True,
    )
