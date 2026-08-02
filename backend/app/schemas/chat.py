from datetime import datetime
from typing import Any, Dict, List, Optional
from uuid import UUID
from pydantic import BaseModel


# ==========================================
# Chat Message Schemas
# ==========================================

class ChatMessageBase(BaseModel):
    role: str  # "user" or "assistant"
    content: str


class ChatMessageCreate(ChatMessageBase):
    session_id: UUID
    citations: Optional[List[Dict[str, Any]]] = None


class ChatMessageUpdate(BaseModel):
    content: Optional[str] = None


class ChatMessageResponse(ChatMessageBase):
    id: UUID
    session_id: UUID
    citations: Optional[List[Dict[str, Any]]] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ==========================================
# Chat Session Schemas
# ==========================================

class ChatSessionBase(BaseModel):
    title: Optional[str] = "New Conversation"


class ChatSessionCreate(ChatSessionBase):
    workspace_id: UUID


class ChatSessionUpdate(BaseModel):
    title: Optional[str] = None


class ChatSessionResponse(ChatSessionBase):
    id: UUID
    workspace_id: UUID
    user_id: UUID
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# Detailed conversation thread containing complete message history
class ChatSessionDetailResponse(ChatSessionResponse):
    messages: List[ChatMessageResponse] = []


# ==========================================
# RAG Query Payload
# ==========================================

class ChatQuery(BaseModel):
    message: str
    
    # Optional metadata filters: e.g., restrict search to a specific Collection
    collection_id: Optional[UUID] = None
