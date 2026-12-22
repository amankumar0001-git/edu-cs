from sqlalchemy import JSON, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base, TimestampMixin


class UserProgress(Base, TimestampMixin):
    __tablename__ = "user_progress"
    __table_args__ = (UniqueConstraint("user_id", name="uq_user_progress_user_id"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("user.id", ondelete="CASCADE"), nullable=False
    )
    profile: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False)
    completed_item_ids: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    weak_topic_ids: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    notes: Mapped[dict[str, str]] = mapped_column(JSON, nullable=False, default=dict)
    quiz_scores: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    # Topic-status lifecycle, spaced-repetition metadata, and project tracking.
    topic_status: Mapped[dict[str, str]] = mapped_column(JSON, nullable=False, default=dict)
    sr_meta: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    projects: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    # Daily study-activity tally (YYYY-MM-DD -> count) for streaks + heatmap.
    activity_log: Mapped[dict[str, int]] = mapped_column(JSON, nullable=False, default=dict)
    last_subject_id: Mapped[str | None] = mapped_column(String, nullable=True)
    # Monotonic change counter, bumped on every write (exposed to clients for a
    # future optimistic-concurrency check; not yet enforced server-side).
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    user = relationship("User", back_populates="progress")