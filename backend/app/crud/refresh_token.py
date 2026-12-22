from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.core import security
from app.core.config import settings
from app.models.refresh_token import RefreshToken


def _is_expired(obj: RefreshToken) -> bool:
    expires_at = obj.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    return expires_at < datetime.now(timezone.utc)


class CRUDRefreshToken:
    def issue(
        self, db: Session, *, user_id: int, family_id: Optional[int] = None
    ) -> tuple[str, int]:
        """Create a refresh token, store its hash, return the raw token. When
        `family_id` is None this starts a new rotation family (family_id = own id)."""
        raw = security.generate_refresh_token()
        expires_at = datetime.now(timezone.utc) + timedelta(
            minutes=settings.REFRESH_TOKEN_EXPIRE_MINUTES
        )
        db_obj = RefreshToken(
            user_id=user_id,
            token_hash=security.hash_refresh_token(raw),
            expires_at=expires_at,
            revoked=False,
            family_id=family_id,
        )
        db.add(db_obj)
        db.flush()  # assign id
        if db_obj.family_id is None:
            db_obj.family_id = db_obj.id
        db.flush()
        return raw, db_obj.family_id

    def active_family(self, db: Session, *, user_id: int, family_id: int) -> bool:
        return db.query(RefreshToken.id).filter(
            RefreshToken.family_id == family_id,
            RefreshToken.user_id == user_id,
            RefreshToken.revoked.is_(False),
            RefreshToken.expires_at > datetime.now(timezone.utc),
        ).first() is not None

    def get_by_hash(self, db: Session, *, raw_token: str) -> Optional[RefreshToken]:
        """Look up a token by hash regardless of revoked state (needed to detect
        reuse of an already-rotated token)."""
        return (
            db.query(RefreshToken)
            .filter(RefreshToken.token_hash == security.hash_refresh_token(raw_token))
            .populate_existing()
            .with_for_update()
            .first()
        )

    def consume(self, db: Session, *, obj: RefreshToken) -> bool:
        """Caller holds the row lock until the successor is committed."""
        if obj.revoked:
            self.revoke_family(db, family_id=obj.family_id or obj.id)
            return False
        if _is_expired(obj):
            return False
        obj.revoked = True
        db.flush()
        return True

    def revoke_all_for_user(self, db: Session, *, user_id: int) -> None:
        db.query(RefreshToken).filter(
            RefreshToken.user_id == user_id, RefreshToken.revoked.is_(False)
        ).update({RefreshToken.revoked: True}, synchronize_session=False)
        db.commit()

    def revoke_family(self, db: Session, *, family_id: int) -> None:
        """Revoke every token in a rotation family (breach response to reuse)."""
        db.query(RefreshToken).filter(
            RefreshToken.family_id == family_id, RefreshToken.revoked.is_(False)
        ).update({RefreshToken.revoked: True}, synchronize_session=False)
        db.commit()

    def purge_expired(self, db: Session) -> int:
        """Delete tokens past their expiry. Revoked-but-unexpired tokens are kept so
        reuse of a rotated token can still be detected until it expires naturally."""
        count = db.query(RefreshToken).filter(
            RefreshToken.expires_at < datetime.now(timezone.utc)
        ).delete()
        db.commit()
        return count


refresh_token = CRUDRefreshToken()
