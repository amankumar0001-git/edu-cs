from datetime import datetime
from typing import Annotated, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from pydantic.alias_generators import to_camel

# H2 — request-body caps (defense in depth behind the 512 KB body-size
# middleware). Bound each note's key and text, and the number of notes, so a
# single progress write can't smuggle an unbounded payload.
NoteKey = Annotated[str, StringConstraints(max_length=200)]
NoteText = Annotated[str, StringConstraints(max_length=10_000)]
NotesMap = Annotated[Dict[NoteKey, NoteText], Field(max_length=1000)]


class CamelModel(BaseModel):
    """Base for schemas that speak camelCase to the frontend but map to
    snake_case ORM columns. Accepts either casing on input; serializes camelCase."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


class QuizScore(CamelModel):
    correct: int
    total: int
    updated_at: str


class SRMeta(CamelModel):
    """Spaced-repetition scheduling metadata for one topic (SM-2-lite)."""

    due_at: str
    interval_days: float = 1
    ease: float = 2.5
    reps: int = 0


class ProjectEntry(CamelModel):
    status: str  # 'idea' | 'building' | 'shipped'
    # Denormalised project-idea text so the Projects page renders without an extra
    # per-subject detail fetch. Bounded to keep the JSON payload sane.
    title: Optional[str] = Field(default=None, max_length=500)
    note: Optional[str] = None
    updated_at: Optional[str] = None


class LearnerProfile(CamelModel):
    goal: str  # 'placements' | 'ai-ml' | 'systems' | 'research' | 'startup'
    weekly_hours: int
    level: str  # 'beginner' | 'steady' | 'advanced'
    mode: str = "steady"  # 'steady' | 'exam'
    exam_date: Optional[str] = None


class UserProgressBase(CamelModel):
    profile: LearnerProfile
    completed_item_ids: List[str]
    weak_topic_ids: List[str]
    notes: NotesMap
    quiz_scores: Dict[str, QuizScore]
    # New (optional, default empty) — backward-compatible with old clients/rows.
    topic_status: Dict[str, str] = {}  # topicKey -> 'learning'|'revised'|'mastered'
    sr_meta: Dict[str, SRMeta] = {}
    projects: Dict[str, ProjectEntry] = {}
    # Daily study-activity tally (YYYY-MM-DD -> number of actions) powering the
    # streak + activity heatmap. Bounded so the map can't grow without limit.
    activity_log: Annotated[Dict[str, int], Field(max_length=1200)] = {}
    last_subject_id: Optional[str] = None
    version: int = 0


class UserProgressCreate(UserProgressBase):
    pass


class UserProgressUpdate(UserProgressBase):
    pass


class UserProgressPatch(CamelModel):
    """Partial update — every field optional. Maps merge by key, id-lists union,
    whole-object fields replace. Used by PATCH /me so concurrent tabs editing
    different sub-documents don't clobber each other."""

    profile: Optional[LearnerProfile] = None
    completed_item_ids: Optional[List[str]] = None
    weak_topic_ids: Optional[List[str]] = None
    notes: Optional[NotesMap] = None
    quiz_scores: Optional[Dict[str, QuizScore]] = None
    topic_status: Optional[Dict[str, str]] = None
    sr_meta: Optional[Dict[str, SRMeta]] = None
    projects: Optional[Dict[str, ProjectEntry]] = None
    activity_log: Optional[Annotated[Dict[str, int], Field(max_length=1200)]] = None
    last_subject_id: Optional[str] = None


class UserProgress(UserProgressBase):
    id: int
    user_id: int
    updated_at: Optional[datetime] = None
