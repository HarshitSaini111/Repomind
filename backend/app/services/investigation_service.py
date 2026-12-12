from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional, Set

from sqlalchemy.orm import Session

from app.models.code_chunk import CodeChunk
from app.models.repository_file import RepositoryFile
from app.schemas.chat import Citation
from app.schemas.intelligence import (
    InvestigateResponse,
    InvestigationRelationship,
    InvestigationStep,
    SymbolItem,
)
from app.services import (
    chat_service,
    embedding_service,
    gemini_service,
    retrieval_service,
    symbol_service,
)
from app.services.repository_service import require_completed_repo

logger = logging.getLogger(__name__)

_MAX_INITIAL_CHUNKS = 8
_MAX_TOTAL_CHUNKS = 14


def _expand_related_chunks(
    db: Session,
    repository_id: str,
    seed_chunks: List[retrieval_service.RankedChunk],
    focus_file: Optional[str],
    all_paths: Set[str],
) -> tuple[List[retrieval_service.RankedChunk], List[SymbolItem], List[InvestigationRelationship]]:
    """
    Bounded Step 2 expansion:
    - Inspect symbols and internal imports of seed files (and optional focus_file)
    - Fetch up to 1 chunk from each directly imported internal file (bounded at _MAX_TOTAL_CHUNKS)
    """
    seen_chunk_ids = {c.chunk_id for c in seed_chunks}
    combined_chunks = list(seed_chunks)
    seed_files: List[str] = []
    if focus_file and focus_file in all_paths:
        seed_files.append(focus_file)
    for c in seed_chunks:
        if c.file_path not in seed_files:
            seed_files.append(c.file_path)

    candidate_files = seed_files[:6]
    file_rows = (
        db.query(RepositoryFile)
        .filter(
            RepositoryFile.repository_id == repository_id,
            RepositoryFile.file_path.in_(candidate_files),
        )
        .all()
    )

    symbols_found: List[SymbolItem] = []
    relationships: List[InvestigationRelationship] = []
    imported_targets: List[str] = []

    for f in file_rows:
        parsed = symbol_service.extract_file_symbols(
            f.file_path, f.language, f.content or "", all_paths
        )
        symbols_found.extend(parsed.symbols[:10])
        for imp in parsed.imports:
            if imp.is_internal and imp.resolved_path:
                relationships.append(
                    InvestigationRelationship(
                        source=f.file_path,
                        target=imp.resolved_path,
                        relation=f"imports ({', '.join(imp.names[:3]) or imp.module})",
                        confidence="confirmed",
                    )
                )
                if imp.resolved_path not in candidate_files and imp.resolved_path not in imported_targets:
                    imported_targets.append(imp.resolved_path)

    # Fetch bounded supplementary chunks from directly imported files (or focus_file)
    extra_files = ([focus_file] if focus_file and focus_file in all_paths else []) + imported_targets[:4]
    if extra_files and len(combined_chunks) < _MAX_TOTAL_CHUNKS:
        extra_rows = (
            db.query(CodeChunk)
            .filter(
                CodeChunk.repository_id == repository_id,
                CodeChunk.file_path.in_(extra_files),
            )
            .order_by(CodeChunk.file_path, CodeChunk.start_line)
            .limit(_MAX_TOTAL_CHUNKS - len(combined_chunks))
            .all()
        )
        for row in extra_rows:
            if row.id in seen_chunk_ids:
                continue
            seen_chunk_ids.add(row.id)
            combined_chunks.append(
                retrieval_service.RankedChunk(
                    chunk_id=row.id,
                    file_path=row.file_path,
                    language=row.language,
                    start_line=row.start_line,
                    end_line=row.end_line,
                    content=row.content,
                    score=0.5,
                )
            )

    return combined_chunks[:_MAX_TOTAL_CHUNKS], symbols_found[:20], relationships[:20]


def _synthesize_investigation(
    question: str,
    chunks: List[retrieval_service.RankedChunk],
    symbols: List[SymbolItem],
    relationships: List[InvestigationRelationship],
) -> Dict[str, Any]:
    """Call Gemini once with strict read-only JSON schema; fallback deterministically if needed."""
    relevant_files = []
    for c in chunks:
        if c.file_path not in relevant_files:
            relevant_files.append(c.file_path)

    fallback_steps = [
        InvestigationStep(
            step_number=idx + 1,
            title=f"Inspect {c.file_path} (L{c.start_line}–L{c.end_line})",
            description=f"Retrieved matching code segment in `{c.file_path}` covering lines {c.start_line}–{c.end_line}.",
            file_path=c.file_path,
            start_line=c.start_line,
            end_line=c.end_line,
            confidence="confirmed",
        )
        for idx, c in enumerate(chunks[:5])
    ]

    fallback = {
        "feature_summary": (
            f"Located {len(chunks)} relevant source sections across {len(relevant_files)} files for: {question}"
            if chunks
            else "Could not locate sufficient matching code chunks in this repository to answer the investigation query."
        ),
        "steps": [s.model_dump() for s in fallback_steps],
        "citation_source_ids": [c.chunk_id for c in chunks[:5]],
        "limitations": (
            ["No matching source snippets were retrieved for this query."]
            if not chunks
            else ["AI model unavailable: these steps are the retrieved code sections only, not a traced workflow."]
        ),
    }

    if not chunks:
        return fallback

    context_block = gemini_service._build_context_block(chunks)
    rel_text = "\n".join(
        f"- {r.source} -> {r.target} ({r.relation}, {r.confidence})" for r in relationships[:12]
    ) or "No direct internal imports extracted between retrieved files."
    sym_text = "\n".join(
        f"- {s.kind} `{s.name}` in {s.file_path} (L{s.start_line}-L{s.end_line})" for s in symbols[:15]
    ) or "No parsed symbols."

    system = (
        "You are RepoMind, a strictly READ-ONLY code investigation analyst.\n"
        f"{gemini_service.UNTRUSTED_DATA_RULE}\n"
        "Never invent files, functions, line numbers or execution paths not present in the sources. "
        "Source lines are prefixed with their real line numbers.\n"
        "Mark each step 'confirmed' (directly shown in the sources) or 'inferred'."
    )
    prompt = (
        f"Investigation Question: {question}\n\n"
        f"Confirmed Internal Imports:\n{rel_text}\n\n"
        f"Discovered Symbols:\n{sym_text}\n\n"
        f"<repository_context>\n{context_block}\n</repository_context>\n\n"
        "Respond ONLY with valid JSON:\n"
        "{\n"
        '  "feature_summary": string,\n'
        '  "steps": [{"step_number": int, "title": string, "description": string, "file_path": string, "start_line": int, "end_line": int, "confidence": "confirmed" | "inferred"}],\n'
        '  "citation_source_ids": string[],\n'
        '  "limitations": string[]\n'
        "}"
    )

    raw = gemini_service.call_gemini_text(
        prompt, temperature=0.2, response_mime_type="application/json", timeout=30.0,
        system_instruction=system,
    )
    if raw:
        parsed = gemini_service._extract_json(raw)
        if parsed and parsed.get("feature_summary"):
            return parsed

    return fallback


def _as_int(value: Any) -> Optional[int]:
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def verify_steps(
    raw_steps: List[Any],
    chunks: List[retrieval_service.RankedChunk],
    all_paths: Set[str],
) -> List[InvestigationStep]:
    """Check every LLM-proposed step against the evidence.

    A step stays 'confirmed' only if its file and line range fall inside a code chunk
    that was actually shown to the model. Unknown files are dropped from the step,
    and line ranges that are not backed by evidence are removed and the step
    downgraded to 'inferred'.
    """
    steps: List[InvestigationStep] = []
    for i, raw_step in enumerate(raw_steps, start=1):
        if not isinstance(raw_step, dict):
            continue
        fp = raw_step.get("file_path")
        if fp not in all_paths:
            fp = None
        start, end = _as_int(raw_step.get("start_line")), _as_int(raw_step.get("end_line"))
        backed = bool(fp) and start is not None and end is not None and any(
            c.file_path == fp and c.start_line <= start <= end <= c.end_line for c in chunks
        )
        conf = raw_step.get("confidence") if raw_step.get("confidence") in ("confirmed", "inferred") else "inferred"
        if not backed:
            start = end = None
            conf = "inferred"
        steps.append(
            InvestigationStep(
                step_number=_as_int(raw_step.get("step_number")) or i,
                title=str(raw_step.get("title") or f"Step {i}")[:200],
                description=str(raw_step.get("description") or "")[:2000],
                file_path=fp,
                start_line=start,
                end_line=end,
                confidence=conf,
            )
        )
    return steps


def investigate(
    db: Session,
    repository_id: str,
    question: str,
    focus_file: Optional[str] = None,
) -> InvestigateResponse:
    """Run a controlled, bounded multi-file code investigation."""
    require_completed_repo(db, repository_id)

    clean_question = question.strip()
    refusal = chat_service._check_fastpath_guardrails(clean_question)
    if refusal:
        return InvestigateResponse(
            repository_id=repository_id,
            question=clean_question,
            feature_summary=refusal,
            steps=[],
            relevant_files=[],
            functions_and_classes=[],
            relationships=[],
            citations=[],
            limitations=["Request refused by security guardrail."],
        )

    # Step 1: Hybrid retrieval
    query_embedding = embedding_service.embed_text(clean_question, task_type="RETRIEVAL_QUERY")
    seed_chunks = retrieval_service.retrieve(
        db=db,
        repository_id=repository_id,
        query=clean_question,
        query_embedding=query_embedding,
    )[:_MAX_INITIAL_CHUNKS]

    all_paths = {
        row[0]
        for row in db.query(RepositoryFile.file_path)
        .filter(RepositoryFile.repository_id == repository_id)
        .all()
    }

    # Step 2: Bounded symbol/import expansion
    chunks, symbols, relationships = _expand_related_chunks(
        db=db,
        repository_id=repository_id,
        seed_chunks=seed_chunks,
        focus_file=focus_file,
        all_paths=all_paths,
    )

    # Step 3: Structured synthesis
    raw_report = _synthesize_investigation(clean_question, chunks, symbols, relationships)

    # Validate citations strictly against retrieved chunks
    chunk_map = {c.chunk_id: c for c in chunks}
    valid_citations: List[Citation] = []
    seen_cids: Set[str] = set()
    for cid in raw_report.get("citation_source_ids", []) or []:
        cid_str = str(cid)
        if cid_str in chunk_map and cid_str not in seen_cids:
            seen_cids.add(cid_str)
            c = chunk_map[cid_str]
            valid_citations.append(
                Citation(
                    chunk_id=c.chunk_id,
                    file_path=c.file_path,
                    start_line=c.start_line,
                    end_line=c.end_line,
                    language=c.language,
                    snippet=c.content[:200] + "..." if len(c.content) > 200 else c.content,
                )
            )

    steps = verify_steps(raw_report.get("steps", []) or [], chunks, all_paths)

    relevant_files = []
    for c in chunks:
        if c.file_path not in relevant_files:
            relevant_files.append(c.file_path)

    limitations = [str(x) for x in (raw_report.get("limitations") or []) if x]
    if not chunks and not limitations:
        limitations.append("No relevant source chunks were found in the indexed repository.")

    return InvestigateResponse(
        repository_id=repository_id,
        question=clean_question,
        feature_summary=str(raw_report.get("feature_summary") or ""),
        steps=steps,
        relevant_files=relevant_files,
        functions_and_classes=symbols,
        relationships=relationships,
        citations=valid_citations,
        limitations=limitations,
    )
