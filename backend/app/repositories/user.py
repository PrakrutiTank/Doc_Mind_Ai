from typing import Any, Dict, List, Optional, Union
from sqlalchemy.orm import Session
from app.core.security import get_password_hash, verify_password
from app.models.user import User, Organization, OrganizationMember
from app.repositories.base import BaseRepository
from app.schemas.user import (
    UserCreate, UserUpdate,
    OrganizationCreate, OrganizationUpdate,
    OrganizationMemberCreate, OrganizationMemberUpdate
)


class UserRepository(BaseRepository[User, UserCreate, UserUpdate]):
    def get_by_email(self, db: Session, *, email: str) -> Optional[User]:
        """Retrieve a user by their unique email address."""
        return db.query(User).filter(User.email == email).first()

    def create(self, db: Session, *, obj_in: UserCreate) -> User:
        """Create a user and automatically hash their cleartext password."""
        db_obj = User(
            email=obj_in.email,
            hashed_password=get_password_hash(obj_in.password),
            full_name=obj_in.full_name,
            is_superuser=obj_in.is_superuser
        )
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

    def update(
        self, db: Session, *, db_obj: User, obj_in: Union[UserUpdate, Dict[str, Any]]
    ) -> User:
        """Update user details, checking and hashing password changes if present."""
        if isinstance(obj_in, dict):
            update_data = obj_in
        else:
            update_data = obj_in.model_dump(exclude_unset=True)
            
        if "password" in update_data and update_data["password"]:
            hashed_password = get_password_hash(update_data["password"])
            del update_data["password"]
            db_obj.hashed_password = hashed_password
            
        return super().update(db, db_obj=db_obj, obj_in=update_data)

    def authenticate(
        self, db: Session, *, email: str, password: str
    ) -> Optional[User]:
        """Authenticate user email and password against stored bcrypt hashes."""
        user = self.get_by_email(db, email=email)
        if not user:
            return None
        if not verify_password(password, user.hashed_password):
            return None
        return user


class OrganizationRepository(
    BaseRepository[Organization, OrganizationCreate, OrganizationUpdate]
):
    def get_by_slug(self, db: Session, *, slug: str) -> Optional[Organization]:
        """Retrieve an organization by its URL-friendly slug."""
        return db.query(Organization).filter(Organization.slug == slug).first()

    def get_user_organizations(self, db: Session, *, user_id: Any) -> List[Organization]:
        """Retrieve all organizations that a specific user belongs to."""
        return (
            db.query(Organization)
            .join(OrganizationMember)
            .filter(OrganizationMember.user_id == user_id)
            .all()
        )


class OrganizationMemberRepository(
    BaseRepository[OrganizationMember, OrganizationMemberCreate, OrganizationMemberUpdate]
):
    def get_member(
        self, db: Session, *, organization_id: Any, user_id: Any
    ) -> Optional[OrganizationMember]:
        """Retrieve membership mapping for a specific user within an organization."""
        return (
            db.query(OrganizationMember)
            .filter(
                OrganizationMember.organization_id == organization_id,
                OrganizationMember.user_id == user_id
            )
            .first()
        )

    def get_member_role(
        self, db: Session, *, organization_id: Any, user_id: Any
    ) -> Optional[str]:
        """Retrieve role classification for a member (e.g., owner, admin)."""
        member = self.get_member(db, organization_id=organization_id, user_id=user_id)
        return member.role if member else None


# Instantiate singletons for dependency injection
user_repo = UserRepository(User)
organization_repo = OrganizationRepository(Organization)
organization_member_repo = OrganizationMemberRepository(OrganizationMember)
