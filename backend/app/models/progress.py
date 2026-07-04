from sqlalchemy import Column, ForeignKey, Integer, JSON, String, UniqueConstraint
from sqlalchemy.orm import relationship

from app.db.base_class import Base, TimestampMixin


class UserProgress(Base, TimestampMixin):
    __tablename__ = "user_progress"
    __table_args__ = (UniqueConstraint("user_id", name="uq_user_progress_user_id"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("user.id", ondelete="CASCADE"), nullable=False
    )
    profile = Column(JSON, nullable=False)
    completed_item_ids = Column(JSON, nullable=False, default=list)
    weak_topic_ids = Column(JSON, nullable=False, default=list)
    notes = Column(JSON, nullable=False, default=dict)
    quiz_scores = Column(JSON, nullable=False, default=dict)
    last_subject_id = Column(String, nullable=True)

    user = relationship("User", back_populates="progress")