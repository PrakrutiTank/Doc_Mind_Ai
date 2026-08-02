from sqlalchemy import Column, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import BaseIdMixin, BaseTimeMixin


class Workspace(Base, BaseIdMixin, BaseTimeMixin):
    __tablename__ = "workspaces"

    organization_id = Column(
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False
    )
    name = Column(String, nullable=False)
    slug = Column(String, index=True, nullable=False)
    
    # We generate a unique collection name for ChromaDB per workspace
    chroma_collection_name = Column(String, unique=True, nullable=False)

    # Relationships
    organization = relationship("Organization", back_populates="workspaces")
    collections = relationship(
        "Collection",
        back_populates="workspace",
        cascade="all, delete-orphan"
    )
    settings = relationship(
        "WorkspaceSettings",
        back_populates="workspace",
        uselist=False,
        cascade="all, delete-orphan"
    )
    chat_sessions = relationship(
        "ChatSession",
        back_populates="workspace",
        cascade="all, delete-orphan"
    )

    __table_args__ = (
        UniqueConstraint("organization_id", "slug", name="uq_org_workspace_slug"),
    )


class Collection(Base, BaseIdMixin, BaseTimeMixin):
    __tablename__ = "collections"

    workspace_id = Column(
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False
    )
    name = Column(String, nullable=False)
    description = Column(String, nullable=True)

    # Relationships
    workspace = relationship("Workspace", back_populates="collections")
    documents = relationship(
        "Document",
        back_populates="collection",
        cascade="all, delete-orphan"
    )

    __table_args__ = (
        UniqueConstraint("workspace_id", "name", name="uq_workspace_collection_name"),
    )
class_name = "Workspace"
