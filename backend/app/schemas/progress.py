from datetime import date, datetime
from math import isfinite
from typing import Annotated, Dict, List, Optional, Self

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator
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


class ProgressWrite(CamelModel):
    """Validate incoming changes while keeping older saved rows readable."""

    @model_validator(mode="after")
    def check_fields(self) -> Self:
        data = self.model_dump(exclude_unset=True)
        for name, value in data.items():
            if isinstance(value, (dict, list)) and len(value) > 5000:
                raise ValueError("Too many entries")
            if name in {"topic_status", "notes", "projects", "quiz_scores", "sr_meta",
                        "completed_item_ids", "weak_topic_ids"}:
                if any(not key.strip() or len(key) > 200 or key in {"__proto__", "prototype", "constructor"}
                       for key in value or []):
                    raise ValueError("Invalid progress key")
        profile = data.get("profile")
        if profile:
            if (profile["goal"] not in {"placements", "ai-ml", "systems", "research", "startup"}
                    or profile["level"] not in {"beginner", "steady", "advanced"}
                    or profile.get("mode", "steady") not in {"steady", "exam"}
                    or not 1 <= profile["weekly_hours"] <= 168):
                raise ValueError("Invalid study plan")
            if profile.get("exam_date"):
                date.fromisoformat(profile["exam_date"])
        if len(data.get("last_subject_id") or "") > 200:
            raise ValueError("Invalid subject")
        if any(status not in {"learning", "revised", "mastered"}
               for status in (data.get("topic_status") or {}).values()):
            raise ValueError("Unknown topic status")
        for project in (data.get("projects") or {}).values():
            if project["status"] not in {"idea", "building", "shipped"} or len(project.get("note") or "") > 10000:
                raise ValueError("Invalid project")
            if project.get("updated_at"):
                datetime.fromisoformat(project["updated_at"])
        for score in (data.get("quiz_scores") or {}).values():
            if not 0 <= score["correct"] <= score["total"] <= 10000:
                raise ValueError("Invalid score")
            datetime.fromisoformat(score["updated_at"])
        for meta in (data.get("sr_meta") or {}).values():
            datetime.fromisoformat(meta["due_at"])
            for field in ("ease", "interval_days", "reps"):
                number = meta.get(field, 0)
                if not 0 <= number <= 1_000_000 or not isfinite(number):
                    raise ValueError("Invalid review schedule")
        for day, count in (data.get("activity_log") or {}).items():
            if date.fromisoformat(day).isoformat() != day or not 0 <= count <= 1_000_000:
                raise ValueError("Invalid activity")
        return self


class UserProgressCreate(UserProgressBase, ProgressWrite):
    pass


class UserProgressUpdate(UserProgressBase, ProgressWrite):
    pass


class UserProgressPatch(ProgressWrite):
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
