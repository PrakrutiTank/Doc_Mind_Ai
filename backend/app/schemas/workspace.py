from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, Field


# ==========================================
# Workspace Schemas
# ==========================================

class WorkspaceBase(BaseModel):
    name: str
    slug: str = Field(..., min_length=2)


class WorkspaceCreate(WorkspaceBase):
    pass


class WorkspaceUpdate(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None


class WorkspaceResponse(WorkspaceBase):
    id: UUID
    organization_id: UUID
    chroma_collection_name: str
    created_at: datetime

    class Config:
        from_attributes = True


# ==========================================
# Collection Schemas
# ==========================================

class CollectionBase(BaseModel):
    name: str
    description: Optional[str] = None


class CollectionCreate(CollectionBase):
    workspace_id: UUID


class CollectionUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None


class CollectionResponse(CollectionBase):
    id: UUID
    workspace_id: UUID
    created_at: datetime

    class Config:
        from_attributes = True
