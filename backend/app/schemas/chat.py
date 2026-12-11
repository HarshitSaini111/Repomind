from __future__ import annotations

from typing import Optional, List
from pydantic import BaseModel


class Citation(BaseModel):
    chunk_id: str
    file_path: str
    start_line: int
    end_line: int
    language: Optional[str] = None
    snippet: Optional[str] = None


class ChatRequest(BaseModel):
    repository_id: Optional[str] = None
    message: str
    conversation_id: Optional[str] = None


class ChatResponse(BaseModel):
    conversation_id: str
    answer: str
    citations: List[Citation]
    insufficient_context: bool


class RenameConversationRequest(BaseModel):
    title: str
