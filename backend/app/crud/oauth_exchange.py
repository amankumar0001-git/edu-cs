from datetime import datetime, timedelta, timezone

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.oauth_exchange import OAuthExchangeCode


class CRUDOAuthExchange:
    def create(self, db: Session, *, jti: str, user_id: int) -> None:
        expires_at = datetime.now(timezone.utc) + timedelta(
            seconds=settings.EXCHANGE_TOKEN_EXPIRE_SECONDS
        )
        db.add(OAuthExchangeCode(jti=jti, user_id=user_id, expires_at=expires_at))
        db.commit()

    def consume(self, db: Session, *, jti: str) -> bool:
        """Atomically delete the code by jti. Returns True only if this call is the
        one that removed it (single-use guarantee); False if unknown/already used."""
        result = db.execute(
            delete(OAuthExchangeCode).where(OAuthExchangeCode.jti == jti)
        )
        db.commit()
        return (result.rowcount or 0) == 1

    def purge_expired(self, db: Session) -> int:
        result = db.execute(
            delete(OAuthExchangeCode).where(
                OAuthExchangeCode.expires_at < datetime.now(timezone.utc)
            )
        )
        db.commit()
        return result.rowcount or 0


oauth_exchange = CRUDOAuthExchange()
