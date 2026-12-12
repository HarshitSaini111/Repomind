from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import List, Optional


WINDOW_SIZE = 120  # lines per chunk
STRIDE = 100       # lines to advance (20-line overlap)


@dataclass
class Chunk:
    id: str
    file_path: str
    language: Optional[str]
    start_line: int   # 1-based inclusive
    end_line: int     # 1-based inclusive
    content: str


def _make_chunk_id(repo_id: str, file_path: str, start_line: int) -> str:
    """Generate deterministic UUID5 for a chunk."""
    name = f"{repo_id}:{file_path}:{start_line}"
    return str(uuid.uuid5(uuid.NAMESPACE_DNS, name))


def chunk_file(
    repo_id: str,
    file_path: str,
    language: Optional[str],
    lines: List[str],
) -> List[Chunk]:
    """
    Chunk file lines into overlapping windows.
    Preserves exact original 1-based line numbers.
    Returns list of Chunk objects.
    """
    total = len(lines)
    if total == 0:
        return []

    chunks: List[Chunk] = []

    if total < 140:
        # Single chunk for small files
        content = "".join(lines).rstrip()  # rstrip only: leading lines keep their numbers
        if not content.strip():
            return []
        chunk = Chunk(
            id=_make_chunk_id(repo_id, file_path, 1),
            file_path=file_path,
            language=language,
            start_line=1,
            end_line=total,
            content=content,
        )
        chunks.append(chunk)
        return chunks

    # Sliding window
    start = 0  # 0-based index
    while start < total:
        end = min(start + WINDOW_SIZE, total)
        # 1-based line numbers
        start_line = start + 1
        end_line = end

        window_lines = lines[start:end]
        content = "".join(window_lines).rstrip()

        if content.strip():  # skip whitespace-only chunks
            chunk = Chunk(
                id=_make_chunk_id(repo_id, file_path, start_line),
                file_path=file_path,
                language=language,
                start_line=start_line,
                end_line=end_line,
                content=content,
            )
            chunks.append(chunk)

        if end >= total:
            break
        start += STRIDE

    return chunks
