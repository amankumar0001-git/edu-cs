from typing import List, Optional

from pydantic import BaseModel


class ResourceContentIn(BaseModel):
    name: str
    url: Optional[str] = None
    type: str = "course"


class SubtopicContentIn(BaseModel):
    title: str
    notes: Optional[str] = None


class TopicContentIn(BaseModel):
    title: str
    importance: str = "medium"
    notes: Optional[str] = None
    subtopics: List[SubtopicContentIn] = []
    resources: List[ResourceContentIn] = []


class ChapterContentIn(BaseModel):
    title: str
    summary: Optional[str] = None
    topics: List[TopicContentIn] = []


class SubjectContentIn(BaseModel):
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


class AdminSubjectRow(BaseModel):
    id: int
    slug: str
    title: str
    content_version: int
    chapters: int
    topics: int
