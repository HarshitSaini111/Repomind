from __future__ import annotations

import logging
import re
from dataclasses import dataclass
from typing import List, Optional, Dict, Any

from sqlalchemy.orm import Session
from sqlalchemy import text

from app.core.config import settings
from app.services import vector_service

logger = logging.getLogger(__name__)


@dataclass
class RankedChunk:
    chunk_id: str
    file_path: str
    language: Optional[str]
    start_line: int
    end_line: int
    content: str
    score: float


def _sanitize_fts_query(query: str) -> str:
    """Sanitize a query string for SQLite FTS5."""
    tokens = re.findall(r'[a-zA-Z0-9_]+', query)
    if not tokens:
        return '""'
    # Match tokens with OR so full questions like "How does auth work?" match relevant keywords
    return " OR ".join(f'"{t}"' for t in tokens if len(t) > 1)


def _keyword_search(
    db: Session,
    repository_id: str,
    query: str,
    k: int,
) -> List[Dict[str, Any]]:
    """Perform FTS5 keyword search, return list of {chunk_id, rank}."""
    sanitized = _sanitize_fts_query(query)
    if not sanitized or sanitized == '""':
        return []

    try:
        sql = text("""
            SELECT chunk_id, bm25(code_chunks_fts) as rank
            FROM code_chunks_fts
            WHERE content MATCH :query
              AND repository_id = :repo_id
            ORDER BY rank
            LIMIT :k
        """)
        rows = db.execute(sql, {"query": sanitized, "repo_id": repository_id, "k": k}).fetchall()
        return [{"chunk_id": row[0], "rank": row[1]} for row in rows]
    except Exception as e:
        logger.warning(f"FTS5 keyword search error: {e}")
        return []


def retrieve(
    db: Session,
    repository_id: str,
    query: str,
    query_embedding: Optional[List[float]],
    semantic_k: Optional[int] = None,
    keyword_k: Optional[int] = None,
) -> List[RankedChunk]:
    """
    Hybrid retrieval: semantic + keyword with RRF fusion.
    Returns up to 10 RankedChunk objects.
    """
    if semantic_k is None:
        semantic_k = settings.SEMANTIC_K
    if keyword_k is None:
        keyword_k = settings.KEYWORD_K

    # 1. Semantic search (skipped when the query could not be embedded)
    semantic_hits = vector_service.query(
        repository_id=repository_id,
        query_embedding=query_embedding,
        k=semantic_k,
    ) if query_embedding else []
    semantic_ids = [h["chunk_id"] for h in semantic_hits]

    # 2. Keyword search
    keyword_hits = _keyword_search(db, repository_id, query, keyword_k)
    keyword_ids = [h["chunk_id"] for h in keyword_hits]

    # 3. RRF fusion: score = sum(1 / (60 + rank)) for each list
    rrf_scores: Dict[str, float] = {}

    for rank, chunk_id in enumerate(semantic_ids):
        rrf_scores[chunk_id] = rrf_scores.get(chunk_id, 0.0) + 1.0 / (60 + rank + 1)

    for rank, chunk_id in enumerate(keyword_ids):
        rrf_scores[chunk_id] = rrf_scores.get(chunk_id, 0.0) + 1.0 / (60 + rank + 1)

    # 4. Sort by score descending, cap at 10
    sorted_ids = sorted(rrf_scores.keys(), key=lambda cid: rrf_scores[cid], reverse=True)[:10]

    if not sorted_ids:
        return []

    # 5. Fetch full content from code_chunks table
    placeholders = ", ".join([f":id_{i}" for i in range(len(sorted_ids))])
    params = {f"id_{i}": chunk_id for i, chunk_id in enumerate(sorted_ids)}
    params["repo_id"] = repository_id

    sql = text(f"""
        SELECT id, file_path, language, start_line, end_line, content
        FROM code_chunks
        WHERE id IN ({placeholders})
          AND repository_id = :repo_id
    """)
    rows = db.execute(sql, params).fetchall()

    # Build lookup by chunk_id
    chunk_map = {row[0]: row for row in rows}

    results = []
    for chunk_id in sorted_ids:
        if chunk_id not in chunk_map:
            continue
        row = chunk_map[chunk_id]
        results.append(RankedChunk(
            chunk_id=row[0],
            file_path=row[1],
            language=row[2],
            start_line=row[3],
            end_line=row[4],
            content=row[5],
            score=rrf_scores[chunk_id],
        ))

    return results
