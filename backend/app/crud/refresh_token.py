from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.core import security
from app.core.config import settings
from app.models.refresh_token import RefreshToken


class CRUDRefreshToken:
    def create(self, db: Session, *, user_id: int) -> str:
        """Create a refresh token, store its hash, return the raw token."""
        raw = security.generate_refresh_token()
        expires_at = datetime.now(timezone.utc) + timedelta(
            minutes=settings.REFRESH_TOKEN_EXPIRE_MINUTES
        )
        db_obj = RefreshToken(
            user_id=user_id,
            token_hash=security.hash_refresh_token(raw),
            expires_at=expires_at,
            revoked=False,
        )
        db.add(db_obj)
        db.commit()
        return raw

    def get_valid(self, db: Session, *, raw_token: str) -> Optional[RefreshToken]:
        obj = (
            db.query(RefreshToken)
            .filter(RefreshToken.token_hash == security.hash_refresh_token(raw_token))
            .first()
        )
        if not obj or obj.revoked:
            return None
        expires_at = obj.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            return None
        return obj

    def revoke(self, db: Session, *, obj: RefreshToken) -> None:
        obj.revoked = True
        db.add(obj)
        db.commit()

    def revoke_all_for_user(self, db: Session, *, user_id: int) -> None:
        db.query(RefreshToken).filter(
            RefreshToken.user_id == user_id, RefreshToken.revoked.is_(False)
        ).update({RefreshToken.revoked: True}, synchronize_session=False)
        db.commit()


refresh_token = CRUDRefreshToken()
