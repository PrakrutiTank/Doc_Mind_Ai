from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, EmailStr, Field


# ==========================================
# User Schemas
# ==========================================

class UserBase(BaseModel):
    email: EmailStr
    full_name: Optional[str] = None
    is_active: bool = True


class UserCreate(UserBase):
    password: str = Field(..., min_length=6)
    is_superuser: bool = False


class UserUpdate(BaseModel):
    password: Optional[str] = Field(None, min_length=6)
    full_name: Optional[str] = None
    is_active: Optional[bool] = None


class UserResponse(UserBase):
    id: UUID
    is_superuser: bool
    created_at: datetime

    class Config:
        from_attributes = True


# ==========================================
# Organization Schemas
# ==========================================

class OrganizationBase(BaseModel):
    name: str
    slug: str = Field(..., min_length=3)


class OrganizationCreate(OrganizationBase):
    pass


class OrganizationUpdate(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None


class OrganizationResponse(OrganizationBase):
    id: UUID
    created_at: datetime

    class Config:
        from_attributes = True


# ==========================================
# Organization Membership Schemas
# ==========================================

class OrganizationMemberBase(BaseModel):
    organization_id: UUID
    user_id: UUID
    role: str  # "owner", "admin", "editor", "viewer"


class OrganizationMemberCreate(BaseModel):
    user_email: EmailStr
    role: str = "viewer"


class OrganizationMemberUpdate(BaseModel):
    role: str


class OrganizationMemberResponse(OrganizationMemberBase):
    id: UUID
    created_at: datetime
    user: Optional[UserResponse] = None

    class Config:
        from_attributes = True


# ==========================================
# Authentication & JWT Payload Schemas
# ==========================================

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenPayload(BaseModel):
    sub: Optional[str] = None
