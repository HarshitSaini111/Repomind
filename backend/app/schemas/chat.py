from __future__ import annotations

from typing import Optional, List
from pydantic import BaseModel, Field


class Citation(BaseModel):
    chunk_id: str
    file_path: str
    start_line: int
    end_line: int
    language: Optional[str] = None
    snippet: Optional[str] = None


class ChatRequest(BaseModel):
    repository_id: Optional[str] = Field(None, max_length=64)
    message: str = Field(..., max_length=4000)
    conversation_id: Optional[str] = Field(None, max_length=64)


class ChatResponse(BaseModel):
    conversation_id: str
    answer: str
    citations: List[Citation]
    insufficient_context: bool


class RenameConversationRequest(BaseModel):
    title: str = Field(..., max_length=120)
