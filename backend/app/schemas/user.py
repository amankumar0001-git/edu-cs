from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserBase(BaseModel):
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: Optional[str] = Field(default=None, max_length=120)


class UserUpdate(BaseModel):
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    password: Optional[str] = Field(default=None, min_length=8, max_length=128)


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    # Plain str on output: synthetic guest emails (e.g. ...@roadmap.local) are
    # not deliverable addresses and must not fail response validation.
    email: Optional[str] = None
    full_name: Optional[str] = None
    is_active: bool = True
    is_guest: bool = False
    is_verified: bool = False
    is_superuser: bool = False
    avatar_url: Optional[str] = None


# Back-compat alias for endpoints/response_models that reference schemas.User
class User(UserPublic):
    pass


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=512)


class RefreshRequest(BaseModel):
    refresh_token: Optional[str] = Field(default=None, min_length=1, max_length=512)
    expected_user_id: Optional[int] = Field(default=None, gt=0)


class ExchangeRequest(BaseModel):
    code: str = Field(min_length=1, max_length=1024)


class GuestUpgradeRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: Optional[str] = Field(default=None, max_length=120)


class TokenData(BaseModel):
    sub: Optional[str] = None


# --- Password reset (C3) ---
class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirm(BaseModel):
    token: str = Field(min_length=1, max_length=512)
    new_password: str = Field(min_length=8, max_length=128)


# --- Account deletion (C4) ---
class AccountDeleteRequest(BaseModel):
    # Required for password accounts (re-auth); ignored for OAuth-only/guest users
    # that have no local password.
    password: Optional[str] = None


class MessageResponse(BaseModel):
    detail: str
