from typing import Any, List, Optional
from sqlalchemy.orm import Session
from app.models.chat import ChatSession, ChatMessage
from app.repositories.base import BaseRepository
from app.schemas.chat import (
    ChatSessionCreate, ChatSessionUpdate,
    ChatMessageCreate, ChatMessageUpdate
)


class ChatSessionRepository(
    BaseRepository[ChatSession, ChatSessionCreate, ChatSessionUpdate]
):
    def get_multi_by_workspace_and_user(
        self, db: Session, *, workspace_id: Any, user_id: Any, skip: int = 0, limit: int = 100
    ) -> List[ChatSession]:
        """Retrieve all active conversations belonging to a user inside a workspace."""
        return (
            db.query(ChatSession)
            .filter(
                ChatSession.workspace_id == workspace_id,
                ChatSession.user_id == user_id
            )
            .order_by(ChatSession.updated_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    def create_session(
        self, db: Session, *, obj_in: ChatSessionCreate, user_id: Any
    ) -> ChatSession:
        """Create a new chat conversation thread."""
        db_obj = ChatSession(
            workspace_id=obj_in.workspace_id,
            user_id=user_id,
            title=obj_in.title or "New Conversation"
        )
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj


class ChatMessageRepository(
    BaseRepository[ChatMessage, ChatMessageCreate, ChatMessageUpdate]
):
    def get_multi_by_session(
        self, db: Session, *, session_id: Any, skip: int = 0, limit: int = 100
    ) -> List[ChatMessage]:
        """Fetch all messages from a conversation session ordered by time."""
        return (
            db.query(ChatMessage)
            .filter(ChatMessage.session_id == session_id)
            .order_by(ChatMessage.created_at.asc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    def create_message(self, db: Session, *, obj_in: ChatMessageCreate) -> ChatMessage:
        """Append a user or assistant response to the conversation history."""
        db_obj = ChatMessage(
            session_id=obj_in.session_id,
            role=obj_in.role,
            content=obj_in.content,
            citations=obj_in.citations
        )
        db.add(db_obj)
        
        # Touch parent session update time to refresh recent lists
        session = db.get(ChatSession, obj_in.session_id)
        if session:
            db.add(session) # Mark dirty to trigger timestamp update
            
        db.commit()
        db.refresh(db_obj)
        return db_obj


# Instantiate singletons for dependency injection
chat_session_repo = ChatSessionRepository(ChatSession)
chat_message_repo = ChatMessageRepository(ChatMessage)
