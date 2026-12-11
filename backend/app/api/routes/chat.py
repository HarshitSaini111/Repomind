from __future__ import annotations

from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.conversation import Conversation, Message
from app.schemas.chat import ChatRequest, ChatResponse, RenameConversationRequest
from app.services import chat_service

router = APIRouter()


@router.post("/chat", response_model=ChatResponse)
def chat_global(
    request: ChatRequest,
    db: Session = Depends(get_db),
) -> ChatResponse:
    if not request.repository_id:
        raise HTTPException(status_code=422, detail={"code": "missing_repo", "message": "repository_id is required"})
    return chat_service.handle_chat(
        db=db,
        repository_id=request.repository_id,
        conversation_id=request.conversation_id,
        message=request.message,
    )


@router.post("/repositories/{repository_id}/chat", response_model=ChatResponse)
def chat_with_repository(
    repository_id: str,
    request: ChatRequest,
    db: Session = Depends(get_db),
) -> ChatResponse:
    return chat_service.handle_chat(
        db=db,
        repository_id=repository_id,
        conversation_id=request.conversation_id,
        message=request.message,
    )


@router.get("/repositories/{repository_id}/conversations")
def list_repository_conversations(
    repository_id: str,
    db: Session = Depends(get_db),
):
    convs = (
        db.query(Conversation)
        .filter(Conversation.repository_id == repository_id)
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
):
    conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    new_title = request.title.strip()
    if not new_title:
        raise HTTPException(status_code=400, detail="Title cannot be empty")
    conv.title = new_title
    db.commit()
    db.refresh(conv)
    return {"id": conv.id, "title": conv.title}


@router.delete("/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: str,
    db: Session = Depends(get_db),
):
    conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    db.query(Message).filter(Message.conversation_id == conversation_id).delete()
    db.delete(conv)
    db.commit()
    return {"status": "deleted", "id": conversation_id}


@router.get("/conversations/{conversation_id}")
def get_conversation_detail(
    conversation_id: str,
    db: Session = Depends(get_db),
):
    conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Conversation not found"})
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
):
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
            "created_at": m.created_at.isoformat() if m.created_at else None,
        }
        for m in msgs
    ]

