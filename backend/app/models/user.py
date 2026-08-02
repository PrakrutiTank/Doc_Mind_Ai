from sqlalchemy import Boolean, Column, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import BaseIdMixin, BaseTimeMixin


class User(Base, BaseIdMixin, BaseTimeMixin):
    __tablename__ = "users"

    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    is_superuser = Column(Boolean, default=False, nullable=False)

    # Relationships
    organizations = relationship(
        "OrganizationMember",
        back_populates="user",
        cascade="all, delete-orphan"
    )
    chat_sessions = relationship(
        "ChatSession",
        back_populates="user",
        cascade="all, delete-orphan"
    )


class Organization(Base, BaseIdMixin, BaseTimeMixin):
    __tablename__ = "organizations"

    name = Column(String, nullable=False)
    slug = Column(String, unique=True, index=True, nullable=False)

    # Relationships
    members = relationship(
        "OrganizationMember",
        back_populates="organization",
        cascade="all, delete-orphan"
    )
    workspaces = relationship(
        "Workspace",
        back_populates="organization",
        cascade="all, delete-orphan"
    )


class OrganizationMember(Base, BaseIdMixin, BaseTimeMixin):
    __tablename__ = "organization_members"

    organization_id = Column(
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False
    )
    user_id = Column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )
    # Roles can be: "owner", "admin", "editor", "viewer"
    role = Column(String, nullable=False)

    # Relationships
    user = relationship("User", back_populates="organizations")
    organization = relationship("Organization", back_populates="members")

    # Enforce uniqueness of user per organization
    __table_args__ = (
        UniqueConstraint("organization_id", "user_id", name="uq_org_user"),
    )
