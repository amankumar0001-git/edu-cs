from sqlalchemy import Column, DateTime, ForeignKey, Integer, String

from app.db.base_class import Base


class EmailToken(Base):
    """Single-use, hashed token for out-of-band email flows: password reset (C3)
    and email verification (H12).

    Only the SHA-256 hash is stored — the raw token lives solely in the emailed
    link — so a database leak cannot be replayed. `used_at` enforces single use;
    `purpose` scopes a token to exactly one flow so a verification token can never
    be used to reset a password (or vice versa)."""

    __tablename__ = "email_token"

    PURPOSE_PASSWORD_RESET = "password_reset"
    PURPOSE_EMAIL_VERIFY = "email_verify"

    id = Column(Integer, primary_key=True, index=True)
    token_hash = Column(String, unique=True, nullable=False, index=True)
    user_id = Column(
        Integer, ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True
    )
    purpose = Column(String, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    used_at = Column(DateTime(timezone=True), nullable=True)
