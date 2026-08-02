from sqlalchemy import Column, ForeignKey, JSON, String
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import BaseIdMixin, BaseTimeMixin


class ChatSession(Base, BaseIdMixin, BaseTimeMixin):
    __tablename__ = "chat_sessions"

    workspace_id = Column(
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False
    )
    user_id = Column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )
    title = Column(String, nullable=False, default="New Conversation")

    # Relationships
    workspace = relationship("Workspace", back_populates="chat_sessions")
    user = relationship("User", back_populates="chat_sessions")
    messages = relationship(
        "ChatMessage",
        back_populates="session",
        cascade="all, delete-orphan",
        order_by="ChatMessage.created_at"
    )


class ChatMessage(Base, BaseIdMixin, BaseTimeMixin):
    __tablename__ = "chat_messages"

    session_id = Column(
        ForeignKey("chat_sessions.id", ondelete="CASCADE"),
        nullable=False
    )
    role = Column(String, nullable=False)  # "user" or "assistant"
    content = Column(String, nullable=False)
    
    # Store source citations dynamically: e.g., [{"document_name": "x.pdf", "page": 3}]
    citations = Column(JSON, nullable=True)

    # Relationships
    session = relationship("ChatSession", back_populates="messages")
