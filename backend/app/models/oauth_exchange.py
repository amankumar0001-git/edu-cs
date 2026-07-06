from sqlalchemy import Column, DateTime, ForeignKey, Integer, String

from app.db.base_class import Base


class OAuthExchangeCode(Base):
    """A single-use, short-lived handoff code minted after OAuth login. The SPA
    exchanges it for a real token pair via /auth/exchange. Storing the code's
    `jti` and deleting it on consume makes the exchange strictly single-use, so a
    replayed handoff URL cannot mint a second session within the token's TTL."""

    __tablename__ = "oauth_exchange_code"

    jti = Column(String, primary_key=True)
    user_id = Column(
        Integer, ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True
    )
    expires_at = Column(DateTime(timezone=True), nullable=False)
