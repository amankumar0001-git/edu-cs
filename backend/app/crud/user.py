import secrets
from datetime import datetime, timezone
from typing import Any, Dict, Optional, Union

from sqlalchemy.orm import Session

from app.core.security import get_password_hash, verify_password
from app.crud.base import CRUDBase
from app.models.user import User
from app.schemas.user import UserCreate, UserUpdate


class CRUDUser(CRUDBase[User, UserCreate, UserUpdate]):
    def get_by_email(self, db: Session, *, email: str) -> Optional[User]:
        return db.query(User).filter(User.email == email).first()

    def get_by_oauth(
        self, db: Session, *, provider: str, sub: str
    ) -> Optional[User]:
        return (
            db.query(User)
            .filter(User.oauth_provider == provider, User.oauth_sub == sub)
            .first()
        )

    def create(self, db: Session, *, obj_in: UserCreate) -> User:
        db_obj = User(
            email=obj_in.email,
            hashed_password=get_password_hash(obj_in.password),
            full_name=obj_in.full_name,
        )
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

    def create_guest(self, db: Session) -> User:
        db_obj = User(
            email=f"guest-{secrets.token_hex(8)}@roadmap.local",
            hashed_password=None,
            is_guest=True,
        )
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

    def create_oauth_user(
        self,
        db: Session,
        *,
        email: str,
        provider: str,
        sub: str,
        full_name: Optional[str] = None,
        avatar_url: Optional[str] = None,
        is_verified: bool = False,
    ) -> User:
        db_obj = User(
            email=email,
            hashed_password=None,
            full_name=full_name,
            avatar_url=avatar_url,
            oauth_provider=provider,
            oauth_sub=sub,
            is_verified=is_verified,
        )
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

    def link_oauth(
        self,
        db: Session,
        *,
        user: User,
        provider: str,
        sub: str,
        avatar_url: Optional[str] = None,
    ) -> User:
        user.oauth_provider = provider
        user.oauth_sub = sub
        user.is_verified = True
        if avatar_url and not user.avatar_url:
            user.avatar_url = avatar_url
        db.add(user)
        db.commit()
        db.refresh(user)
        return user

    def upgrade_guest(
        self,
        db: Session,
        *,
        user: User,
        email: str,
        password: str,
        full_name: Optional[str] = None,
    ) -> User:
        """Attach real credentials to a guest account, preserving its id (and
        therefore its saved progress). Both mutations run in a single transaction
        so a partial failure cannot leave the account in an inconsistent state (M9)."""
        user.email = email
        user.hashed_password = get_password_hash(password)
        user.is_guest = False
        if full_name:
            user.full_name = full_name
        db.add(user)
        db.flush()   # validate constraints before the refresh-token revoke
        db.refresh(user)
        return user

    def update(
        self, db: Session, *, db_obj: User, obj_in: Union[UserUpdate, Dict[str, Any]]
    ) -> User:
        if isinstance(obj_in, dict):
            update_data = obj_in
        else:
            update_data = obj_in.model_dump(exclude_unset=True)
        if update_data.get("password"):
            update_data["hashed_password"] = get_password_hash(update_data["password"])
        update_data.pop("password", None)
        return super().update(db, db_obj=db_obj, obj_in=update_data)

    def authenticate(
        self, db: Session, *, email: str, password: str
    ) -> Optional[User]:
        user = self.get_by_email(db, email=email)
        if not user or not user.hashed_password:
            return None
        if not verify_password(password, user.hashed_password):
            return None
        return user

    def set_password(self, db: Session, *, user: User, password: str) -> User:
        """Set a new password (C3 reset). Caller is responsible for revoking the
        user's refresh tokens so a reset logs out every device."""
        user.hashed_password = get_password_hash(password)
        db.add(user)
        db.commit()
        db.refresh(user)
        return user

    def mark_verified(self, db: Session, *, user: User) -> User:
        """Flip is_verified after the user proves control of their inbox (H12)."""
        user.is_verified = True
        db.add(user)
        db.commit()
        db.refresh(user)
        return user

    def soft_delete(self, db: Session, *, user: User) -> User:
        """Account deletion (C4): stamp deleted_at and deactivate immediately. The
        row is retained for a grace window, then hard-purged out of band."""
        user.deleted_at = datetime.now(timezone.utc)
        user.is_active = False
        db.add(user)
        db.commit()
        db.refresh(user)
        return user

    def is_active(self, user: User) -> bool:
        return user.is_active


user = CRUDUser(User)
