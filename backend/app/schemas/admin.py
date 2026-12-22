from typing import Annotated, List, Optional

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator
from pydantic.alias_generators import to_camel

# Titles are the natural key used to match rows on reconcile, so a blank title is
# invalid — it can't identify a row and (unchecked) would collide with siblings.
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class CamelModel(BaseModel):
    """Base for schemas that speak camelCase to the frontend but map to
    snake_case ORM columns. Accepts either casing on input; serializes camelCase.
    Matches every other schema module — without this, admin PUT bodies sent as
    camelCase (prerequisitesNote, aiWorldConnection, ...) would silently fail to
    populate those fields and reset them to their defaults."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


class ResourceContentIn(CamelModel):
    name: Title
    url: Optional[str] = Field(default=None, max_length=2048)
    type: str = Field(default="course", max_length=64)

    @field_validator("url")
    @classmethod
    def external_link(cls, value: Optional[str]) -> Optional[str]:
        if value:
            from urllib.parse import urlsplit

            parsed = urlsplit(value)
            if parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username or parsed.password:
                raise ValueError("Use an HTTP or HTTPS resource link.")
        return value


class SubtopicContentIn(CamelModel):
    title: Title
    notes: Optional[str] = None


class TopicContentIn(CamelModel):
    title: Title
    importance: str = "medium"
    notes: Optional[str] = None
    subtopics: List[SubtopicContentIn] = []
    resources: List[ResourceContentIn] = []


class ChapterContentIn(CamelModel):
    title: Title
    summary: Optional[str] = None
    topics: List[TopicContentIn] = []


class SubjectContentIn(CamelModel):
    """A subject's authored content (H11) — the same shape as a content.json entry.
    Reconciled in place; matched by natural key so topic ids (and learner progress)
    survive edits."""

    description: Optional[str] = None
    textbooks: List[str] = []
    concepts: List[str] = []
    outcomes: List[str] = []
    prerequisites_note: List[str] = []
    practice_focus: List[str] = []
    pitfalls: List[str] = []
    project_ideas: List[str] = []
    ai_world_connection: List[str] = []
    resources: List[ResourceContentIn] = []
    chapters: List[ChapterContentIn] = []


class AdminSubjectRow(CamelModel):
    id: int
    slug: str
    title: str
    content_version: int
    chapters: int
    topics: int


# --- Read shapes for the editor (mirror the *ContentIn hierarchy, plus a
# database `id` at every level so the frontend has a stable React key while
# editing — matching is still done server-side by natural key on save, not id). ---


class ResourceContentOut(ResourceContentIn):
    id: int


class SubtopicContentOut(SubtopicContentIn):
    id: int


class TopicContentOut(CamelModel):
    id: int
    title: str
    importance: str
    notes: Optional[str] = None
    subtopics: List[SubtopicContentOut] = []
    resources: List[ResourceContentOut] = []


class ChapterContentOut(CamelModel):
    id: int
    title: str
    summary: Optional[str] = None
    topics: List[TopicContentOut] = []


class SubjectContentOut(CamelModel):
    """A subject's current content in the same shape `SubjectContentIn` expects,
    so the editor can GET, edit, and PUT back without any field remapping. Carries
    content_version so the editor can send it back as an optimistic-concurrency guard."""

    content_version: int
    description: Optional[str] = None
    textbooks: List[str] = []
    concepts: List[str] = []
    outcomes: List[str] = []
    prerequisites_note: List[str] = []
    practice_focus: List[str] = []
    pitfalls: List[str] = []
    project_ideas: List[str] = []
    ai_world_connection: List[str] = []
    resources: List[ResourceContentOut] = []
    chapters: List[ChapterContentOut] = []
