import uuid
from typing import Any, List, Optional
from sqlalchemy.orm import Session
from app.models.workspace import Workspace, Collection
from app.models.settings import WorkspaceSettings
from app.repositories.base import BaseRepository
from app.schemas.workspace import (
    WorkspaceCreate, WorkspaceUpdate,
    CollectionCreate, CollectionUpdate
)


class WorkspaceRepository(BaseRepository[Workspace, WorkspaceCreate, WorkspaceUpdate]):
    def get_by_org_and_slug(
        self, db: Session, *, organization_id: Any, slug: str
    ) -> Optional[Workspace]:
        """Retrieve a workspace by slug identifier within an organization context."""
        return (
            db.query(Workspace)
            .filter(Workspace.organization_id == organization_id, Workspace.slug == slug)
            .first()
        )

    def get_multi_by_org(
        self, db: Session, *, organization_id: Any, skip: int = 0, limit: int = 100
    ) -> List[Workspace]:
        """Fetch all workspaces belonging to a specific organization."""
        return (
            db.query(Workspace)
            .filter(Workspace.organization_id == organization_id)
            .offset(skip)
            .limit(limit)
            .all()
        )

    def create_with_org(
        self, db: Session, *, obj_in: WorkspaceCreate, organization_id: Any
    ) -> Workspace:
        """
        Create a workspace, generate a unique collection name for ChromaDB,
        and seed default workspace settings.
        """
        # Create unique ChromaDB vector identifier
        chroma_col_name = f"ws_{uuid.uuid4().hex}"
        
        db_obj = Workspace(
            organization_id=organization_id,
            name=obj_in.name,
            slug=obj_in.slug,
            chroma_collection_name=chroma_col_name
        )
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        
        # Seed default workspace configuration parameters
        default_settings = WorkspaceSettings(workspace_id=db_obj.id)
        db.add(default_settings)
        db.commit()
        db.refresh(db_obj)
        
        return db_obj


class CollectionRepository(BaseRepository[Collection, CollectionCreate, CollectionUpdate]):
    def get_by_workspace_and_name(
        self, db: Session, *, workspace_id: Any, name: str
    ) -> Optional[Collection]:
        """Retrieve a collection inside a workspace by its unique name."""
        return (
            db.query(Collection)
            .filter(Collection.workspace_id == workspace_id, Collection.name == name)
            .first()
        )

    def get_multi_by_workspace(
        self, db: Session, *, workspace_id: Any, skip: int = 0, limit: int = 100
    ) -> List[Collection]:
        """Fetch all collections belonging to a specific workspace."""
        return (
            db.query(Collection)
            .filter(Collection.workspace_id == workspace_id)
            .offset(skip)
            .limit(limit)
            .all()
        )


# Instantiate singletons for dependency injection
workspace_repo = WorkspaceRepository(Workspace)
collection_repo = CollectionRepository(Collection)
