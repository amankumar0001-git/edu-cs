from typing import List, Optional

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


class ResourceOut(CamelModel):
    id: int
    name: str
    url: Optional[str] = None
    type: str


class SubtopicOut(CamelModel):
    id: int
    title: str
    notes: Optional[str] = None


class TopicOut(CamelModel):
    id: int
    title: str
    importance: str
    notes: Optional[str] = None
    subtopics: List[SubtopicOut] = []
    resources: List[ResourceOut] = []


class ChapterOut(CamelModel):
    id: int
    title: str
    summary: Optional[str] = None
    topics: List[TopicOut] = []


class SubjectSummary(CamelModel):
    id: int
    slug: str
    code: Optional[str] = None
    title: str
    description: Optional[str] = None
    track_id: int
    track_slug: Optional[str] = None
    difficulty: int
    est_hours: Optional[int] = None
    position: int
    content_version: int = 1
    textbooks: List[str] = []
    concepts: List[str] = []
    outcomes: List[str] = []
    # Slugs of the subjects that must be completed first (for gating).
    prerequisites: List[str] = []
    # Topic ids let the client compute per-subject progress and derive subject
    # completion (all topics done) without fetching the full detail.
    topic_count: int = 0
    topic_ids: List[int] = []


class SubjectDetail(SubjectSummary):
    prerequisites_note: List[str] = []
    practice_focus: List[str] = []
    pitfalls: List[str] = []
    project_ideas: List[str] = []
    ai_world_connection: List[str] = []
    chapters: List[ChapterOut] = []
    resources: List[ResourceOut] = []


class TrackOut(CamelModel):
    id: int
    slug: str
    title: str
    description: Optional[str] = None
    kind: str
    position: int
    subjects: List[SubjectSummary] = []


class GraphNode(CamelModel):
    slug: str
    title: str
    track_slug: str
    kind: str


class GraphEdge(CamelModel):
    # `from` (dependent subject) requires `to` (prerequisite subject)
    from_slug: str
    to_slug: str


class GraphOut(CamelModel):
    nodes: List[GraphNode] = []
    edges: List[GraphEdge] = []
