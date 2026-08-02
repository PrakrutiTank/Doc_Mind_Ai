from typing import Any
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import get_db, get_workspace_membership
from app.models.user import OrganizationMember
from app.repositories.workspace import workspace_repo
from app.schemas.settings import WorkspaceSettingsResponse, WorkspaceSettingsUpdate

router = APIRouter()


@router.get("/workspaces/{workspace_id}/settings", response_model=WorkspaceSettingsResponse)
def read_workspace_settings(
    workspace_id: UUID,
    db: Session = Depends(get_db),
    _member: OrganizationMember = Depends(get_workspace_membership)
) -> Any:
    """
    Retrieve default RAG and model endpoint parameters configured for a workspace.
    """
    workspace = workspace_repo.get(db, id=workspace_id)
    if not workspace or not workspace.settings:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace configurations not found."
        )
    return workspace.settings


@router.put("/workspaces/{workspace_id}/settings", response_model=WorkspaceSettingsResponse)
def update_workspace_settings(
    workspace_id: UUID,
    *,
    db: Session = Depends(get_db),
    settings_in: WorkspaceSettingsUpdate,
    member: OrganizationMember = Depends(get_workspace_membership)
) -> Any:
    """
    Update models, chunk thresholds, and generation parameters for a workspace.
    Restrict updates to owners, admins, or editors.
    """
    # Role gate checking
    if member.role not in ["owner", "admin", "editor"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions to modify workspace configurations."
        )
        
    workspace = workspace_repo.get(db, id=workspace_id)
    if not workspace or not workspace.settings:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace configurations not found."
        )

    # Use standard repository base update behavior
    from app.repositories.base import BaseRepository
    from app.models.settings import WorkspaceSettings
    
    settings_repo = BaseRepository(WorkspaceSettings)
    updated_settings = settings_repo.update(db, db_obj=workspace.settings, obj_in=settings_in)
    
    return updated_settings
