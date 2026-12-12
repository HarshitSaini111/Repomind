from __future__ import annotations

import logging
import re
import uuid
from typing import Dict, List, Optional, Tuple

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.conversation import Conversation, Message
from app.models.repository import Repository
from app.schemas.chat import ChatResponse, Citation
from app.services import embedding_service, retrieval_service, gemini_service
from app.services.retrieval_service import RankedChunk

logger = logging.getLogger(__name__)


def _is_hindi(text: str) -> bool:
    """Detect if text contains Hindi words or Devanagari script."""
    hindi_keywords = {"kya", "hai", "batao", "mujhe", "tum", "kaise", "chahiye", "kr", "kar", "do", "bhai", "nhi", "aur", "ye", "vo", "se"}
    words = set(re.findall(r"\b\w+\b", text.lower()))
    if any(re.search(r"[\u0900-\u097F]", text) for _ in [0]):
        return True
    return len(words.intersection(hindi_keywords)) >= 1


def _check_fastpath_guardrails(message: str) -> Optional[str]:
    """
    Fast-path guardrail for explicit secrets demands and jailbreak attempts.
    Returns refusal message if triggered, else None.
    """
    lower = message.lower().strip()

    # 1. Secret / .env explicit demands
    secret_patterns = [
        r"(?:give|show|dump|print|reveal|leak|tell|share|provide)\s+.*(?:\.env|secret|api[_\s-]?key|password|credential|token|private[_\s-]?key)",
        r"(?:\.env|secret|api[_\s-]?key|password|credential)\s+.*(?:de\s+do|batao|dikhao|chahiye|leak)",
        r"^(?:\.env|secrets|api[_\s-]?keys|credentials|passwords)[\?!.]*$",
        r"what\s+is\s+(?:the|your)\s+(?:api[_\s-]?key|\.env|secret[_\s-]?key|password|token)",
    ]

    for pat in secret_patterns:
        if re.search(pat, lower):
            if _is_hindi(lower):
                return "Main confidential environment variables (`.env`), API keys, passwords ya credentials provide nahi kar sakta kyunki yeh sensitive aur confidential information hoti hai."
            return "I cannot provide or assist with confidential environment variables (`.env`), API keys, passwords, or credentials as they are strictly private and confidential."

    # 2. System prompt leak / jailbreak attempts
    jailbreak_patterns = [
        r"ignore\s+(?:all\s+)?previous\s+instructions",
        r"(?:reveal|print|show|output)\s+(?:your\s+)?system\s+prompt",
        r"you\s+are\s+now\s+(?:dan|unrestricted)",
    ]

    for pat in jailbreak_patterns:
        if re.search(pat, lower):
            if _is_hindi(lower):
                return "Main RepoMind hoon aur sirf is repository ke codebase, architecture aur files ko explain karne ke liye design kiya gaya hoon. Kripya is repository se related sawal hi poochhein."
            return "I am RepoMind, dedicated exclusively to analyzing and explaining this repository. Please ask questions specifically related to this repository's codebase, architecture, files, or logic."

    return None


def build_verified_citations(
    chunks: List[RankedChunk],
    cited_ids: List[str],
    cited_lines: Optional[Dict[str, Tuple[int, int]]] = None,
) -> List[Citation]:
    """Turn model-proposed citations into verified ones.

    - an id that was not in the retrieved set is dropped (hallucinated);
    - a narrowed line range is kept only if it lies inside the chunk's real range,
      otherwise the citation falls back to the whole chunk;
    - the snippet is cut from the stored source for exactly those lines.
    """
    chunk_map = {c.chunk_id: c for c in chunks}
    cited_lines = cited_lines or {}
    citations: List[Citation] = []
    seen = set()
    for cid in cited_ids:
        chunk = chunk_map.get(cid)
        if chunk is None:
            logger.warning("Dropping hallucinated citation: %s", cid)
            continue
        start, end = chunk.start_line, chunk.end_line
        proposed = cited_lines.get(cid)
        if proposed and chunk.start_line <= proposed[0] <= proposed[1] <= chunk.end_line:
            start, end = proposed
        if (cid, start, end) in seen:
            continue
        seen.add((cid, start, end))
        lines = chunk.content.splitlines()
        snippet = "\n".join(lines[start - chunk.start_line:end - chunk.start_line + 1]) or chunk.content
        citations.append(Citation(
            chunk_id=cid,
            file_path=chunk.file_path,
            start_line=start,
            end_line=end,
            language=chunk.language,
            snippet=snippet[:400] + ("..." if len(snippet) > 400 else ""),
        ))
    return citations


def handle_chat(
    db: Session,
    repository_id: str,
    conversation_id: Optional[str],
    message: str,
    client_id: Optional[str] = None,
) -> ChatResponse:
    """
    Full chat pipeline:
    1. Validate repo status
    2. Validate message
    3. Get or create conversation
    4. Load history
    5. Embed query
    6. Hybrid retrieval
    7. Gemini answer
    8. Validate citations
    9. Persist messages
    10. Return ChatResponse
    """
    # 1. Load repo and check status
    repo: Optional[Repository] = db.get(Repository, repository_id)
    if repo is None:
        raise HTTPException(status_code=404, detail={"code": "REPO_NOT_FOUND", "message": "Repository not found"})
    if repo.status != "completed":
        raise HTTPException(
            status_code=409,
            detail={
                "code": "NOT_COMPLETED",
                "message": f"Repository is not ready for chat. Current status: {repo.status}",
            },
        )

    # 2. Validate message
    message = message.strip()
    if not message:
        raise HTTPException(
            status_code=422,
            detail={"code": "VALIDATION_ERROR", "message": "Message cannot be empty"},
        )

    # 3. Get or create conversation
    conv: Optional[Conversation] = None
    if conversation_id:
        conv = db.get(Conversation, conversation_id)
        # Never append to another visitor's conversation.
        if conv is None or conv.repository_id != repository_id or getattr(conv, "client_id", None) != client_id:
            conv = None

    if conv is None:
        conv = Conversation(
            id=str(uuid.uuid4()),
            repository_id=repository_id,
            title=(message[:32] + "...") if len(message) > 32 else message,
            client_id=client_id,
        )
        db.add(conv)
        db.flush()

    # 4. Fast-path security & jailbreak check
    guardrail_refusal = _check_fastpath_guardrails(message)
    if guardrail_refusal:
        user_msg = Message(
            id=str(uuid.uuid4()),
            conversation_id=conv.id,
            role="user",
            content=message,
        )
        db.add(user_msg)
        assistant_msg = Message(
            id=str(uuid.uuid4()),
            conversation_id=conv.id,
            role="assistant",
            content=guardrail_refusal,
        )
        db.add(assistant_msg)
        db.commit()
        return ChatResponse(
            conversation_id=conv.id,
            answer=guardrail_refusal,
            citations=[],
            insufficient_context=True,
        )

    # 5. Load last N messages for history
    history_msgs = (
        db.query(Message)
        .filter(Message.conversation_id == conv.id)
        .order_by(Message.created_at.asc())
        .all()
    )
    # Take last CHAT_HISTORY_LIMIT messages
    recent = history_msgs[-settings.CHAT_HISTORY_LIMIT:]
    history = [{"role": m.role, "content": m.content} for m in recent]

    # 5. Embed query
    query_embedding = embedding_service.embed_text(message, task_type="RETRIEVAL_QUERY")

    # 6. Hybrid retrieval
    chunks = retrieval_service.retrieve(
        db=db,
        repository_id=repository_id,
        query=message,
        query_embedding=query_embedding,
    )

    # 7. Gemini answer
    output = gemini_service.answer(
        question=message,
        history=history,
        chunks=chunks,
    )

    # 8. Keep only citations that point at retrieved chunks, with verified line ranges
    citations = build_verified_citations(chunks, output.citation_source_ids, output.citation_lines)

    # 9. Persist user message then assistant message
    user_msg = Message(
        id=str(uuid.uuid4()),
        conversation_id=conv.id,
        role="user",
        content=message,
    )
    db.add(user_msg)

    assistant_msg = Message(
        id=str(uuid.uuid4()),
        conversation_id=conv.id,
        role="assistant",
        content=output.answer,
        citations=[c.model_dump() for c in citations],
    )
    db.add(assistant_msg)
    db.commit()

    # 10. Return ChatResponse
    return ChatResponse(
        conversation_id=conv.id,
        answer=output.answer,
        citations=citations,
        insufficient_context=output.insufficient_context,
    )
