from sqlalchemy import Boolean, Column, DateTime, Integer, String, UniqueConstraint
from sqlalchemy.orm import relationship

from app.db.base_class import Base, TimestampMixin


class User(Base, TimestampMixin):
    __tablename__ = "user"
    __table_args__ = (
        UniqueConstraint("oauth_provider", "oauth_sub", name="uq_user_oauth"),
    )

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    # Nullable: OAuth-only and guest users may not have a local password.
    hashed_password = Column(String, nullable=True)
    is_active = Column(Boolean(), default=True, nullable=False)
    is_superuser = Column(Boolean(), default=False, nullable=False)
    is_guest = Column(Boolean(), default=False, nullable=False)
    is_verified = Column(Boolean(), default=False, nullable=False)
    # Soft-delete (C4): set on account-deletion request; the row is deactivated
    # immediately and hard-purged after a grace window. NULL = active account.
    deleted_at = Column(DateTime(timezone=True), nullable=True)
    avatar_url = Column(String, nullable=True)
    # OAuth linkage (e.g. provider="google", sub=Google account id)
    oauth_provider = Column(String, nullable=True)
    oauth_sub = Column(String, nullable=True)

    progress = relationship(
        "UserProgress",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )
    refresh_tokens = relationship(
        "RefreshToken", back_populates="user", cascade="all, delete-orphan"
    )
