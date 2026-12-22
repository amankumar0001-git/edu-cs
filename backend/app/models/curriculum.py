"""Curriculum content model: track -> subject -> chapter -> topic -> subtopic,
with resources attached to subjects/topics and directed subject prerequisites.

Enum-like columns (track.kind, topic.importance, resource.type) are stored as
plain strings and validated at the application layer to keep migrations simple.
"""
from sqlalchemy import (
    JSON,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base, TimestampMixin


class Track(Base, TimestampMixin):
    __tablename__ = "track"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String, unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    kind: Mapped[str] = mapped_column(String, nullable=False)  # foundation | core | ai_ml | robotics
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    subjects = relationship(
        "Subject",
        back_populates="track",
        order_by="Subject.position",
        cascade="all, delete-orphan",
    )


class Subject(Base, TimestampMixin):
    __tablename__ = "subject"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String, unique=True, index=True, nullable=False)
    code: Mapped[str | None] = mapped_column(String, nullable=True)
    title: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    track_id: Mapped[int] = mapped_column(Integer, ForeignKey("track.id", ondelete="CASCADE"), nullable=False, index=True)
    difficulty: Mapped[int] = mapped_column(Integer, nullable=False, default=1)  # 1..5
    est_hours: Mapped[int | None] = mapped_column(Integer, nullable=True)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # Bumped whenever this subject's content is edited via the admin API (H11/M14),
    # so clients can detect "curriculum updated" and answer "which version did this
    # learner complete?".
    content_version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)

    # Rich JSON fields carried over from the original roadmap content shape.
    textbooks: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    concepts: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    outcomes: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    prerequisites_note: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    practice_focus: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    pitfalls: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    project_ideas: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    ai_world_connection: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)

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

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    subject_id: Mapped[int] = mapped_column(Integer, ForeignKey("subject.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String, nullable=False)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    subject = relationship("Subject", back_populates="chapters")
    topics = relationship(
        "Topic",
        back_populates="chapter",
        order_by="Topic.position",
        cascade="all, delete-orphan",
    )


class Topic(Base, TimestampMixin):
    __tablename__ = "topic"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    chapter_id: Mapped[int] = mapped_column(Integer, ForeignKey("chapter.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String, nullable=False)
    importance: Mapped[str] = mapped_column(String, nullable=False, default="medium")  # high | medium | low
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)  # written study/theory content (markdown)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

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

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    topic_id: Mapped[int] = mapped_column(Integer, ForeignKey("topic.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    topic = relationship("Topic", back_populates="subtopics")


class Resource(Base, TimestampMixin):
    __tablename__ = "resource"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    # Attached to either a subject or a topic (exactly one in practice).
    subject_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("subject.id", ondelete="CASCADE"), nullable=True, index=True)
    topic_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("topic.id", ondelete="CASCADE"), nullable=True, index=True)
    name: Mapped[str] = mapped_column(String, nullable=False)
    url: Mapped[str | None] = mapped_column(String, nullable=True)
    type: Mapped[str] = mapped_column(String, nullable=False, default="course")  # book | course | practice | video
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    subject = relationship("Subject", back_populates="resources", foreign_keys=[subject_id])
    topic = relationship("Topic", back_populates="resources", foreign_keys=[topic_id])


class Prerequisite(Base, TimestampMixin):
    """Directed edge: `subject_id` depends on `prereq_subject_id`."""

    __tablename__ = "prerequisite"
    __table_args__ = (
        UniqueConstraint("subject_id", "prereq_subject_id", name="uq_prerequisite_edge"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    subject_id: Mapped[int] = mapped_column(Integer, ForeignKey("subject.id", ondelete="CASCADE"), nullable=False, index=True)
    prereq_subject_id: Mapped[int] = mapped_column(Integer, ForeignKey("subject.id", ondelete="CASCADE"), nullable=False, index=True)

    subject = relationship("Subject", foreign_keys=[subject_id], back_populates="prerequisites")
    prereq_subject = relationship("Subject", foreign_keys=[prereq_subject_id])
