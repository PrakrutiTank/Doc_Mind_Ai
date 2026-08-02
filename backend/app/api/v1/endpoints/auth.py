from datetime import timedelta
from typing import Any
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.core import security
from app.core.config import settings
from app.core.deps import get_db, get_current_active_user
from app.models.user import User
from app.repositories.user import user_repo, organization_repo, organization_member_repo
from app.repositories.workspace import workspace_repo
from app.schemas.user import UserCreate, UserResponse, UserUpdate, Token
from app.schemas.workspace import WorkspaceCreate

router = APIRouter()


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register_user(
    *,
    db: Session = Depends(get_db),
    user_in: UserCreate
) -> Any:
    """
    Register a new user account, automatically seeding a personal Organization
    and a default Workspace to enable immediate access to RAG features.
    """
    # 1. Check if user already exists
    user = user_repo.get_by_email(db, email=user_in.email)
    if user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email address already exists."
        )

    # 2. Register User
    new_user = user_repo.create(db, obj_in=user_in)

    # 3. Create Default Organization
    org_name = f"{new_user.full_name or new_user.email.split('@')[0]}'s Org"
    # Create simple URL friendly slug
    org_slug = f"org-{new_user.id.hex[:8]}"
    
    from app.schemas.user import OrganizationCreate, OrganizationMemberCreate
    org_in = OrganizationCreate(name=org_name, slug=org_slug)
    new_org = organization_repo.create(db, obj_in=org_in)

    # 4. Map User to Organization as OWNER
    member_in = OrganizationMemberCreate(user_email=new_user.email, role="owner")
    from app.models.user import OrganizationMember
    assoc_member = OrganizationMember(
        organization_id=new_org.id,
        user_id=new_user.id,
        role="owner"
    )
    db.add(assoc_member)
    db.commit()

    # 5. Seed default workspace in the organization
    ws_in = WorkspaceCreate(name="Default Workspace", slug="default-workspace")
    workspace_repo.create_with_org(db, obj_in=ws_in, organization_id=new_org.id)

    return new_user


@router.post("/login/access-token", response_model=Token)
def login_access_token(
    db: Session = Depends(get_db),
    form_data: OAuth2PasswordRequestForm = Depends()
) -> Any:
    """
    OAuth2 compatible token login, returning a JWT access token upon successful authentication.
    """
    user = user_repo.authenticate(
        db, email=form_data.username, password=form_data.password
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect email or password"
        )
    elif not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Inactive user account"
        )
        
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return {
        "access_token": security.create_access_token(
            user.id, expires_delta=access_token_expires
        ),
        "token_type": "bearer",
    }


@router.get("/me", response_model=UserResponse)
def read_user_me(
    current_user: User = Depends(get_current_active_user),
) -> Any:
    """
    Retrieve profile details for the currently logged-in user.
    """
    return current_user


@router.put("/me", response_model=UserResponse)
def update_user_me(
    *,
    db: Session = Depends(get_db),
    user_in: UserUpdate,
    current_user: User = Depends(get_current_active_user),
) -> Any:
    """
    Update profile details for the currently logged-in user.
    """
    updated_user = user_repo.update(db, db_obj=current_user, obj_in=user_in)
    return updated_user


@router.post("/forgot-password")
def forgot_password(
    *,
    email: str,
    db: Session = Depends(get_db)
) -> Any:
    """
    Initiate password reset flow (sends status code, token integration mock).
    """
    user = user_repo.get_by_email(db, email=email)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    return {"message": "Password reset email has been successfully initialized."}
