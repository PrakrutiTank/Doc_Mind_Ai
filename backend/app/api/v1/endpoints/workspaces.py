from typing import Any, List
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status, Response
from sqlalchemy.orm import Session

from app.core.deps import (
    get_db,
    get_current_active_user,
    CheckOrgRole,
    get_workspace_membership
)
from app.models.user import User, OrganizationMember
from app.repositories.workspace import workspace_repo, collection_repo
from app.repositories.user import organization_member_repo, organization_repo
from app.schemas.workspace import (
    WorkspaceCreate,
    WorkspaceResponse,
    WorkspaceUpdate,
    CollectionCreate,
    CollectionResponse,
    CollectionUpdate
)

router = APIRouter()


# ==========================================
# Workspace Endpoints
# ==========================================

@router.get("/workspaces", response_model=List[WorkspaceResponse])
def read_all_user_workspaces(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Any:
    """
    Retrieve all workspaces across all organizations the user belongs to.
    """
    orgs = organization_repo.get_user_organizations(db, user_id=current_user.id)
    workspaces = []
    for org in orgs:
        workspaces.extend(workspace_repo.get_multi_by_org(db, organization_id=org.id))
    return workspaces


@router.get("/organizations/{org_id}/workspaces", response_model=List[WorkspaceResponse])
def read_workspaces(
    org_id: UUID,
    db: Session = Depends(get_db),
    # Ensure user has access to organization
    _member: OrganizationMember = Depends(CheckOrgRole(["owner", "admin", "editor", "viewer"]))
) -> Any:
    """
    List all workspaces belonging to an organization.
    """
    workspaces = workspace_repo.get_multi_by_org(db, organization_id=org_id)
    return workspaces


@router.post("/organizations/{org_id}/workspaces", response_model=WorkspaceResponse, status_code=status.HTTP_201_CREATED)
def create_workspace(
    org_id: UUID,
    *,
    db: Session = Depends(get_db),
    workspace_in: WorkspaceCreate,
    # Restrict creation to owners/admins
    _member: OrganizationMember = Depends(CheckOrgRole(["owner", "admin"]))
) -> Any:
    """
    Create a new workspace within an organization and seed defaults.
    """
    # Check if slug is already used in this org
    existing = workspace_repo.get_by_org_and_slug(db, organization_id=org_id, slug=workspace_in.slug)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A workspace with this slug already exists in the organization."
        )
    return workspace_repo.create_with_org(db, obj_in=workspace_in, organization_id=org_id)


@router.get("/workspaces/{workspace_id}", response_model=WorkspaceResponse)
def read_workspace(
    workspace_id: UUID,
    db: Session = Depends(get_db),
    _member: OrganizationMember = Depends(get_workspace_membership)
) -> Any:
    """
    Retrieve specific details of a workspace.
    """
    workspace = workspace_repo.get(db, id=workspace_id)
    return workspace


@router.put("/workspaces/{workspace_id}", response_model=WorkspaceResponse)
def update_workspace(
    workspace_id: UUID,
    *,
    db: Session = Depends(get_db),
    workspace_in: WorkspaceUpdate,
    member: OrganizationMember = Depends(get_workspace_membership)
) -> Any:
    """
    Update workspace name or slug. Restrict to owner, admin, or editors.
    """
    if member.role not in ["owner", "admin", "editor"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions to modify this workspace."
        )
    workspace = workspace_repo.get(db, id=workspace_id)
    updated_workspace = workspace_repo.update(db, db_obj=workspace, obj_in=workspace_in)
    return updated_workspace


@router.delete("/workspaces/{workspace_id}", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
def delete_workspace(
    workspace_id: UUID,
    *,
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_workspace_membership)
) -> Response:
    """
    Delete a workspace, clean up associated vector indices and documents. Restrict to owners/admins.
    """
    if member.role not in ["owner", "admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions to delete workspaces."
        )
    
    workspace = workspace_repo.get(db, id=workspace_id)
    
    # Try deleting Chroma vector collections if vector store client is responsive
    from app.services.vector_store import vector_store_service
    try:
        vector_store_service.chroma_client.delete_collection(workspace.chroma_collection_name)
    except Exception as e:
        print(f"Failed to clear ChromaDB vector collections during workspace deletion: {e}")
        
    workspace_repo.remove(db, id=workspace_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ==========================================
# Collection (Folders) Endpoints
# ==========================================

@router.get("/workspaces/{workspace_id}/collections", response_model=List[CollectionResponse])
def read_collections(
    workspace_id: UUID,
    db: Session = Depends(get_db),
    _member: OrganizationMember = Depends(get_workspace_membership)
) -> Any:
    """
    List all document collections inside a workspace.
    """
    return collection_repo.get_multi_by_workspace(db, workspace_id=workspace_id)


@router.post("/workspaces/{workspace_id}/collections", response_model=CollectionResponse, status_code=status.HTTP_201_CREATED)
def create_collection(
    workspace_id: UUID,
    *,
    db: Session = Depends(get_db),
    collection_in: CollectionCreate,
    member: OrganizationMember = Depends(get_workspace_membership)
) -> Any:
    """
    Create a collection inside a workspace. Restrict to owner, admin, or editors.
    """
    if member.role not in ["owner", "admin", "editor"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions to create collections."
        )
        
    if collection_in.workspace_id != workspace_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Collection workspace ID path mismatch."
        )

    # Check for name collisions inside the workspace
    existing = collection_repo.get_by_workspace_and_name(
        db, workspace_id=workspace_id, name=collection_in.name
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A collection with this name already exists in this workspace."
        )

    return collection_repo.create(db, obj_in=collection_in)


def get_collection_membership(
    collection_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> OrganizationMember:
    """Helper validator injecting collection membership context."""
    collection = collection_repo.get(db, id=collection_id)
    if not collection:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Collection not found"
        )
    workspace = workspace_repo.get(db, id=collection.workspace_id)
    member = organization_member_repo.get_member(
        db, organization_id=workspace.organization_id, user_id=current_user.id
    )
    if not member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied to collection"
        )
    return member


@router.delete("/collections/{collection_id}", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
def delete_collection(
    collection_id: UUID,
    *,
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_collection_membership)
) -> Response:
    """
    Delete a collection and cascade delete documents. Restrict to owners/admins/editors.
    """
    if member.role not in ["owner", "admin", "editor"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions to delete collections."
        )
    collection_repo.remove(db, id=collection_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
