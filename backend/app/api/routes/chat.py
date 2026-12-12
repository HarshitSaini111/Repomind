from __future__ import annotations

from typing import Optional, List
import uuid

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.conversation import Conversation, Message
from app.schemas.chat import ChatRequest, ChatResponse, RenameConversationRequest
from app.services import chat_service


def get_client_id(x_client_id: Optional[str] = Header(None)) -> Optional[str]:
    """The browser's random id. No header = the shared bucket (API clients, curl)."""
    if x_client_id is None:
        return None
    try:
        return str(uuid.UUID(x_client_id))
    except ValueError:
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "X-Client-Id must be a UUID"})


def _owned_conversation(db: Session, conversation_id: str, client_id: Optional[str]) -> Conversation:
    """A visitor only sees conversations started from their own browser.
    Someone else's conversation is reported as 404 so its existence is not revealed."""
    conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conv or conv.client_id != client_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Conversation not found"})
    return conv

router = APIRouter()


@router.post("/chat", response_model=ChatResponse)
def chat_global(
    request: ChatRequest,
    db: Session = Depends(get_db),
    client_id: Optional[str] = Depends(get_client_id),
) -> ChatResponse:
    if not request.repository_id:
        raise HTTPException(status_code=422, detail={"code": "missing_repo", "message": "repository_id is required"})
    return chat_service.handle_chat(
        db=db,
        repository_id=request.repository_id,
        conversation_id=request.conversation_id,
        message=request.message,
        client_id=client_id,
    )


@router.post("/repositories/{repository_id}/chat", response_model=ChatResponse)
def chat_with_repository(
    repository_id: str,
    request: ChatRequest,
    db: Session = Depends(get_db),
    client_id: Optional[str] = Depends(get_client_id),
) -> ChatResponse:
    return chat_service.handle_chat(
        db=db,
        repository_id=repository_id,
        conversation_id=request.conversation_id,
        message=request.message,
        client_id=client_id,
    )


@router.get("/repositories/{repository_id}/conversations")
def list_repository_conversations(
    repository_id: str,
    db: Session = Depends(get_db),
    client_id: Optional[str] = Depends(get_client_id),
):
    convs = (
        db.query(Conversation)
        .filter(Conversation.repository_id == repository_id, Conversation.client_id == client_id)
        .order_by(Conversation.created_at.desc())
        .all()
    )
    result = []
    for c in convs:
        if c.title:
            title = c.title
        else:
            first_msg = (
                db.query(Message)
                .filter(Message.conversation_id == c.id, Message.role == "user")
                .order_by(Message.created_at.asc())
                .first()
            )
            title = (
                (first_msg.content[:32] + "...") if first_msg and len(first_msg.content) > 32
                else (first_msg.content if first_msg else "New Conversation")
            )
        result.append({
            "id": c.id,
            "title": title,
            "created_at": c.created_at.isoformat() if c.created_at else None,
            "updated_at": c.updated_at.isoformat() if c.updated_at else None,
        })
    return result


@router.patch("/conversations/{conversation_id}")
def rename_conversation(
    conversation_id: str,
    request: RenameConversationRequest,
    db: Session = Depends(get_db),
    client_id: Optional[str] = Depends(get_client_id),
):
    conv = _owned_conversation(db, conversation_id, client_id)
    new_title = request.title.strip()
    if not new_title:
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "Title cannot be empty"})
    conv.title = new_title
    db.commit()
    db.refresh(conv)
    return {"id": conv.id, "title": conv.title}


@router.delete("/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: str,
    db: Session = Depends(get_db),
    client_id: Optional[str] = Depends(get_client_id),
):
    conv = _owned_conversation(db, conversation_id, client_id)
    db.query(Message).filter(Message.conversation_id == conversation_id).delete()
    db.delete(conv)
    db.commit()
    return {"status": "deleted", "id": conversation_id}


@router.get("/conversations/{conversation_id}")
def get_conversation_detail(
    conversation_id: str,
    db: Session = Depends(get_db),
    client_id: Optional[str] = Depends(get_client_id),
):
    conv = _owned_conversation(db, conversation_id, client_id)
    msgs = (
        db.query(Message)
        .filter(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.asc())
        .all()
    )
    return {
        "id": conv.id,
        "repository_id": conv.repository_id,
        "title": conv.title,
        "created_at": conv.created_at.isoformat() if conv.created_at else None,
        "updated_at": conv.updated_at.isoformat() if conv.updated_at else None,
        "messages": [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "created_at": m.created_at.isoformat() if m.created_at else None,
            }
            for m in msgs
        ],
    }


@router.get("/conversations/{conversation_id}/messages")
def get_conversation_messages(
    conversation_id: str,
    db: Session = Depends(get_db),
    client_id: Optional[str] = Depends(get_client_id),
):
    _owned_conversation(db, conversation_id, client_id)
    msgs = (
        db.query(Message)
        .filter(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.asc())
        .all()
    )
    return [
        {
            "id": m.id,
            "role": m.role,
            "content": m.content,
            "citations": m.citations or [],
            "created_at": m.created_at.isoformat() if m.created_at else None,
        }
        for m in msgs
    ]

