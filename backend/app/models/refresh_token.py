from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from app.db.base_class import Base, TimestampMixin


class RefreshToken(Base, TimestampMixin):
    """A hashed, revocable refresh token. The raw token is only ever returned to
    the client once; we store its SHA-256 hash so a DB leak can't be replayed."""

    __tablename__ = "refresh_token"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True
    )
    token_hash = Column(String, unique=True, index=True, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    revoked = Column(Boolean, default=False, nullable=False)
    # Rotation chain: all tokens descended from one login share a family_id (the
    # id of the first token in the chain). Presenting an already-rotated (revoked)
    # token is a theft signal → the whole family is revoked. Nullable for tokens
    # issued before this column existed (treated as their own family).
    family_id = Column(Integer, nullable=True, index=True)

    user = relationship("User", back_populates="refresh_tokens")
