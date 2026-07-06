from sqlalchemy import Column, Date, ForeignKey, Integer, PrimaryKeyConstraint

from app.db.base_class import Base


class AiUsage(Base):
    """Per-user, per-day AI usage counters for cost-quota enforcement (H3).

    One row per (user, UTC day). `requests` and token counters accumulate via an
    upsert after each AI call; the endpoint checks the day's totals before calling
    Groq and returns 429 once a cap is hit — bounding burnable spend beyond the
    per-minute rate limit."""

    __tablename__ = "ai_usage"
    __table_args__ = (PrimaryKeyConstraint("user_id", "day", name="pk_ai_usage"),)

    user_id = Column(
        Integer, ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True
    )
    day = Column(Date, nullable=False)
    requests = Column(Integer, nullable=False, default=0)
    tokens_in = Column(Integer, nullable=False, default=0)
    tokens_out = Column(Integer, nullable=False, default=0)
