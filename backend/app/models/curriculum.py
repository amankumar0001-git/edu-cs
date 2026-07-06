"""Curriculum content model: track -> subject -> chapter -> topic -> subtopic,
with resources attached to subjects/topics and directed subject prerequisites.

Enum-like columns (track.kind, topic.importance, resource.type) are stored as
plain strings and validated at the application layer to keep migrations simple.
"""
from sqlalchemy import (
    JSON,
    Column,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.db.base_class import Base, TimestampMixin


class Track(Base, TimestampMixin):
    __tablename__ = "track"

    id = Column(Integer, primary_key=True, index=True)
    slug = Column(String, unique=True, index=True, nullable=False)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    kind = Column(String, nullable=False)  # foundation | core | ai_ml | robotics
    position = Column(Integer, nullable=False, default=0)

    subjects = relationship(
        "Subject",
        back_populates="track",
        order_by="Subject.position",
        cascade="all, delete-orphan",
    )


class Subject(Base, TimestampMixin):
    __tablename__ = "subject"

    id = Column(Integer, primary_key=True, index=True)
    slug = Column(String, unique=True, index=True, nullable=False)
    code = Column(String, nullable=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    track_id = Column(Integer, ForeignKey("track.id", ondelete="CASCADE"), nullable=False, index=True)
    difficulty = Column(Integer, nullable=False, default=1)  # 1..5
    est_hours = Column(Integer, nullable=True)
    position = Column(Integer, nullable=False, default=0)
    # Bumped whenever this subject's content is edited via the admin API (H11/M14),
    # so clients can detect "curriculum updated" and answer "which version did this
    # learner complete?".
    content_version = Column(Integer, nullable=False, default=1)

    # Rich JSON fields carried over from the original roadmap content shape.
    textbooks = Column(JSON, nullable=False, default=list)
    concepts = Column(JSON, nullable=False, default=list)
    outcomes = Column(JSON, nullable=False, default=list)
    prerequisites_note = Column(JSON, nullable=False, default=list)
    practice_focus = Column(JSON, nullable=False, default=list)
    pitfalls = Column(JSON, nullable=False, default=list)
    project_ideas = Column(JSON, nullable=False, default=list)
    ai_world_connection = Column(JSON, nullable=False, default=list)

    track = relationship("Track", back_populates="subjects")
    chapters = relationship(
        "Chapter",
        back_populates="subject",
        order_by="Chapter.position",
        cascade="all, delete-orphan",
    )
    resources = relationship(
        "Resource",
        back_populates="subject",
        order_by="Resource.position",
        cascade="all, delete-orphan",
        primaryjoin="Subject.id == Resource.subject_id",
    )
    # Prerequisite subjects this subject depends on.
    prerequisites = relationship(
        "Prerequisite",
        foreign_keys="Prerequisite.subject_id",
        back_populates="subject",
        cascade="all, delete-orphan",
    )


class Chapter(Base, TimestampMixin):
    __tablename__ = "chapter"

    id = Column(Integer, primary_key=True, index=True)
    subject_id = Column(Integer, ForeignKey("subject.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String, nullable=False)
    summary = Column(Text, nullable=True)
    position = Column(Integer, nullable=False, default=0)

    subject = relationship("Subject", back_populates="chapters")
    topics = relationship(
        "Topic",
        back_populates="chapter",
        order_by="Topic.position",
        cascade="all, delete-orphan",
    )


class Topic(Base, TimestampMixin):
    __tablename__ = "topic"

    id = Column(Integer, primary_key=True, index=True)
    chapter_id = Column(Integer, ForeignKey("chapter.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String, nullable=False)
    importance = Column(String, nullable=False, default="medium")  # high | medium | low
    notes = Column(Text, nullable=True)  # written study/theory content (markdown)
    position = Column(Integer, nullable=False, default=0)

    chapter = relationship("Chapter", back_populates="topics")
    subtopics = relationship(
        "Subtopic",
        back_populates="topic",
        order_by="Subtopic.position",
        cascade="all, delete-orphan",
    )
    resources = relationship(
        "Resource",
        back_populates="topic",
        order_by="Resource.position",
        cascade="all, delete-orphan",
        primaryjoin="Topic.id == Resource.topic_id",
    )


class Subtopic(Base, TimestampMixin):
    __tablename__ = "subtopic"

    id = Column(Integer, primary_key=True, index=True)
    topic_id = Column(Integer, ForeignKey("topic.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String, nullable=False)
    notes = Column(Text, nullable=True)
    position = Column(Integer, nullable=False, default=0)

    topic = relationship("Topic", back_populates="subtopics")


class Resource(Base, TimestampMixin):
    __tablename__ = "resource"

    id = Column(Integer, primary_key=True, index=True)
    # Attached to either a subject or a topic (exactly one in practice).
    subject_id = Column(Integer, ForeignKey("subject.id", ondelete="CASCADE"), nullable=True, index=True)
    topic_id = Column(Integer, ForeignKey("topic.id", ondelete="CASCADE"), nullable=True, index=True)
    name = Column(String, nullable=False)
    url = Column(String, nullable=True)
    type = Column(String, nullable=False, default="course")  # book | course | practice | video
    position = Column(Integer, nullable=False, default=0)

    subject = relationship("Subject", back_populates="resources", foreign_keys=[subject_id])
    topic = relationship("Topic", back_populates="resources", foreign_keys=[topic_id])


class Prerequisite(Base, TimestampMixin):
    """Directed edge: `subject_id` depends on `prereq_subject_id`."""

    __tablename__ = "prerequisite"
    __table_args__ = (
        UniqueConstraint("subject_id", "prereq_subject_id", name="uq_prerequisite_edge"),
    )

    id = Column(Integer, primary_key=True, index=True)
    subject_id = Column(Integer, ForeignKey("subject.id", ondelete="CASCADE"), nullable=False, index=True)
    prereq_subject_id = Column(Integer, ForeignKey("subject.id", ondelete="CASCADE"), nullable=False, index=True)

    subject = relationship("Subject", foreign_keys=[subject_id], back_populates="prerequisites")
    prereq_subject = relationship("Subject", foreign_keys=[prereq_subject_id])
