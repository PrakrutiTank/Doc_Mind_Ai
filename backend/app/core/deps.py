from typing import Generator, List
from uuid import UUID
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import SessionLocal
from app.core.security import ALGORITHM
from app.models.user import User, OrganizationMember
from app.repositories.user import user_repo, organization_member_repo
from app.repositories.workspace import workspace_repo
from app.schemas.user import TokenPayload

# OAuth2 schema definition using BEARER authentication
reusable_oauth2 = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/auth/login/access-token"
)


def get_db() -> Generator[Session, None, None]:
    """Database session generator to inject DB sessions into API routes."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_current_user(
    db: Session = Depends(get_db), token: str = Depends(reusable_oauth2)
) -> User:
    """Decode, validate, and retrieve the current authenticated user from JWT bearer tokens."""
    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[ALGORITHM]
        )
        token_data = TokenPayload(**payload)
    except (JWTError, ValidationError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
        )
        
    user = user_repo.get(db, id=token_data.sub)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    return user


def get_current_active_user(
    current_user: User = Depends(get_current_user),
) -> User:
    """Ensure that the authenticated user is currently active."""
    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Inactive user"
        )
    return current_user


def get_current_active_superuser(
    current_user: User = Depends(get_current_active_user),
) -> User:
    """Ensure that the authenticated user is a platform superuser."""
    if not current_user.is_superuser:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The user does not have enough privileges"
        )
    return current_user


class CheckOrgRole:
    def __init__(self, allowed_roles: List[str]):
        """Dependency class constructor enforcing specific organization membership roles."""
        self.allowed_roles = allowed_roles

    def __call__(
        self,
        org_id: UUID,
        db: Session = Depends(get_db),
        current_user: User = Depends(get_current_active_user)
    ) -> OrganizationMember:
        """Enforce role checking for the provided organization ID path/query parameter."""
        member = organization_member_repo.get_member(
            db, organization_id=org_id, user_id=current_user.id
        )
        if not member:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not a member of this organization"
            )
        if member.role not in self.allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions within the organization"
            )
        return member


def get_workspace_membership(
    workspace_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> OrganizationMember:
    """
    Dependency ensuring the user has active membership inside the parent organization
    of a target workspace.
    """
    workspace = workspace_repo.get(db, id=workspace_id)
    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace not found"
        )
        
    member = organization_member_repo.get_member(
        db, organization_id=workspace.organization_id, user_id=current_user.id
    )
    if not member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied to this workspace's organization"
        )
    return member
