from sqlalchemy import Column, Date, ForeignKey, Integer, PrimaryKeyConstraint

from app.db.base_class import Base


class AiUsage(Base):
    """Per-user, per-day AI usage counters for cost-quota enforcement (H3).

    A conditional upsert reserves a request and token budget per provider
    attempt. Usage reconciliation releases unused capacity, while incomplete
    calls keep their reservation until the UTC day rolls over."""

    __tablename__ = "ai_usage"
    __table_args__ = (PrimaryKeyConstraint("user_id", "day", name="pk_ai_usage"),)

    user_id = Column(
        Integer, ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True
    )
    day = Column(Date, nullable=False)
    requests = Column(Integer, nullable=False, default=0)
    tokens_in = Column(Integer, nullable=False, default=0)
    tokens_out = Column(Integer, nullable=False, default=0)
