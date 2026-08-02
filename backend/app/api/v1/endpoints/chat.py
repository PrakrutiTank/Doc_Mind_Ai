from typing import Any, List
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.deps import (
    get_db,
    get_current_active_user,
    get_workspace_membership
)
from app.models.user import User, OrganizationMember
from app.models.chat import ChatSession
from app.repositories.chat import chat_session_repo, chat_message_repo
from app.repositories.workspace import workspace_repo
from app.schemas.chat import (
    ChatQuery,
    ChatSessionCreate,
    ChatSessionResponse,
    ChatSessionDetailResponse,
    ChatSessionUpdate
)
from app.services.rag import rag_service

router = APIRouter()


def get_chat_session_membership(
    session_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> ChatSession:
    """Helper validator ensuring the current user owns the chat session."""
    session = chat_session_repo.get(db, id=session_id)
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Chat session not found."
        )
    if session.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied to this chat session."
        )
    return session


# ==========================================
# Chat Session Management Endpoints
# ==========================================

@router.get("/workspaces/{workspace_id}/sessions", response_model=List[ChatSessionResponse])
def read_chat_sessions(
    workspace_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    _member: OrganizationMember = Depends(get_workspace_membership)
) -> Any:
    """
    Retrieve all conversation histories belonging to a user inside a workspace context.
    """
    return chat_session_repo.get_multi_by_workspace_and_user(
        db, workspace_id=workspace_id, user_id=current_user.id
    )


@router.post("/workspaces/{workspace_id}/sessions", response_model=ChatSessionResponse, status_code=status.HTTP_201_CREATED)
def create_chat_session(
    workspace_id: UUID,
    *,
    db: Session = Depends(get_db),
    session_in: ChatSessionCreate,
    current_user: User = Depends(get_current_active_user),
    _member: OrganizationMember = Depends(get_workspace_membership)
) -> Any:
    """
    Create a new conversation session inside a workspace.
    """
    if session_in.workspace_id != workspace_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Session workspace ID path mismatch."
        )
    return chat_session_repo.create_session(db, obj_in=session_in, user_id=current_user.id)


@router.get("/sessions/{session_id}", response_model=ChatSessionDetailResponse)
def read_chat_session_details(
    session_id: UUID,
    db: Session = Depends(get_db),
    session: ChatSession = Depends(get_chat_session_membership)
) -> Any:
    """
    Retrieve detail parameters and chronological message logs of a specific chat session.
    """
    return session


@router.put("/sessions/{session_id}", response_model=ChatSessionResponse)
def update_chat_session(
    session_id: UUID,
    *,
    db: Session = Depends(get_db),
    session_in: ChatSessionUpdate,
    session: ChatSession = Depends(get_chat_session_membership)
) -> Any:
    """
    Rename a conversation session title.
    """
    return chat_session_repo.update(db, db_obj=session, obj_in=session_in)


@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
def delete_chat_session(
    session_id: UUID,
    db: Session = Depends(get_db),
    _session: ChatSession = Depends(get_chat_session_membership)
) -> Response:
    """
    Remove a chat conversation session and cascade delete all messages.
    """
    chat_session_repo.remove(db, id=session_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ==========================================
# RAG Streaming Query Endpoint
# ==========================================

@router.post("/sessions/{session_id}/query")
def query_rag_session(
    session_id: UUID,
    *,
    db: Session = Depends(get_db),
    query_in: ChatQuery,
    session: ChatSession = Depends(get_chat_session_membership)
) -> Any:
    """
    Submit a prompt to the workspace RAG pipeline. Returns a Server-Sent Events (SSE)
    chunk stream of LLM tokens, with deduplicated citations pre-flushed in the header.
    """
    workspace = workspace_repo.get(db, id=session.workspace_id)
    
    # Generate the stream generator
    stream_generator = rag_service.stream_rag_response(
        db=db,
        session_id=session_id,
        workspace_settings=workspace.settings,
        chroma_collection_name=workspace.chroma_collection_name,
        query=query_in.message,
        collection_id=query_in.collection_id
    )

    return StreamingResponse(
        stream_generator,
        media_type="text/event-stream"
    )
