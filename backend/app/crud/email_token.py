import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy import delete, update
from sqlalchemy.orm import Session

from app.models.email_token import EmailToken


def _hash(raw: str) -> str:
    """SHA-256 for storage/lookup. Safe without a slow hash because the token is
    already high-entropy random."""
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


class CRUDEmailToken:
    def create(
        self, db: Session, *, user_id: int, purpose: str, ttl_minutes: int
    ) -> str:
        """Mint a high-entropy token, store only its hash, and return the raw token
        (which travels solely in the emailed link)."""
        raw = secrets.token_urlsafe(48)
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=ttl_minutes)
        db.add(
            EmailToken(
                token_hash=_hash(raw),
                user_id=user_id,
                purpose=purpose,
                expires_at=expires_at,
            )
        )
        db.commit()
        return raw

    def consume(
        self, db: Session, *, raw_token: str, purpose: str
    ) -> Optional[int]:
        """Validate and single-use-consume a token for the given purpose. Atomic:
        the UPDATE ... WHERE used_at IS NULL ... RETURNING means only ONE concurrent
        caller can claim the token. Returns the user_id on success, else None
        (unknown / wrong purpose / expired / already used)."""
        now = datetime.now(timezone.utc)
        stmt = (
            update(EmailToken)
            .where(
                EmailToken.token_hash == _hash(raw_token),
                EmailToken.purpose == purpose,
                EmailToken.used_at.is_(None),
                EmailToken.expires_at >= now,
            )
            .values(used_at=now)
            .returning(EmailToken.user_id)
        )
        result = db.execute(stmt)
        db.commit()
        row = result.first()
        return row[0] if row else None

    def invalidate_for_user(
        self, db: Session, *, user_id: int, purpose: str
    ) -> None:
        """Drop a user's outstanding (unused) tokens of a purpose — e.g. before
        issuing a new reset link so only the latest one is live."""
        db.execute(
            delete(EmailToken).where(
                EmailToken.user_id == user_id,
                EmailToken.purpose == purpose,
                EmailToken.used_at.is_(None),
            )
        )
        db.commit()

    def purge_expired(self, db: Session) -> int:
        result = db.execute(
            delete(EmailToken).where(
                EmailToken.expires_at < datetime.now(timezone.utc)
            )
        )
        db.commit()
        return result.rowcount or 0


email_token = CRUDEmailToken()
