from typing import List, Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.curriculum import (  # noqa: F401
    Chapter,
    Prerequisite,
    Subject,
    Topic,
    Track,
)
from app.schemas.curriculum import (
    ChapterOut,
    GraphEdge,
    GraphNode,
    GraphOut,
    ResourceOut,
    SubjectDetail,
    SubjectSummary,
    TrackOut,
)

# --- ORM -> schema assembly -------------------------------------------------


def _prereq_slugs(subject: Subject) -> List[str]:
    return [p.prereq_subject.slug for p in subject.prerequisites if p.prereq_subject]


def _topic_ids(subject: Subject) -> List[int]:
    return [t.id for ch in subject.chapters for t in ch.topics]


def subject_summary(subject: Subject) -> SubjectSummary:
    ids = _topic_ids(subject)
    return SubjectSummary(
        id=subject.id,
        slug=subject.slug,
        code=subject.code,
        title=subject.title,
        description=subject.description,
        track_id=subject.track_id,
        track_slug=subject.track.slug if subject.track else None,
        difficulty=subject.difficulty,
        est_hours=subject.est_hours,
        position=subject.position,
        content_version=subject.content_version,
        textbooks=subject.textbooks or [],
        concepts=subject.concepts or [],
        outcomes=subject.outcomes or [],
        prerequisites=_prereq_slugs(subject),
        topic_count=len(ids),
        topic_ids=ids,
    )


def subject_detail(subject: Subject) -> SubjectDetail:
    ids = _topic_ids(subject)
    return SubjectDetail(
        id=subject.id,
        slug=subject.slug,
        code=subject.code,
        title=subject.title,
        description=subject.description,
        track_id=subject.track_id,
        track_slug=subject.track.slug if subject.track else None,
        difficulty=subject.difficulty,
        est_hours=subject.est_hours,
        position=subject.position,
        content_version=subject.content_version,
        textbooks=subject.textbooks or [],
        concepts=subject.concepts or [],
        outcomes=subject.outcomes or [],
        prerequisites=_prereq_slugs(subject),
        topic_count=len(ids),
        topic_ids=ids,
        prerequisites_note=subject.prerequisites_note or [],
        practice_focus=subject.practice_focus or [],
        pitfalls=subject.pitfalls or [],
        project_ideas=subject.project_ideas or [],
        ai_world_connection=subject.ai_world_connection or [],
        chapters=[ChapterOut.model_validate(c) for c in subject.chapters],
        resources=[ResourceOut.model_validate(r) for r in subject.resources],
    )


# --- Queries ----------------------------------------------------------------


class CRUDCurriculum:
    def collection_version(self, db: Session) -> str:
        """A cheap fingerprint of the whole curriculum for ETag/caching. Changes
        whenever any subject's content_version bumps (admin edits, via the content
        service) or a subject is added/removed. content_version only increments, so
        the sum is monotonic — a stable, collision-resistant cache key computed in
        one aggregate query (far cheaper than serializing the full tree)."""
        count, total, latest = db.query(
            func.count(Subject.id),
            func.coalesce(func.sum(Subject.content_version), 0),
            func.coalesce(func.max(Subject.content_version), 0),
        ).one()
        return f"{count}-{int(total)}-{int(latest)}"

    def subject_version(self, db: Session, *, slug: str) -> Optional[int]:
        """The content_version for one subject, or None if the slug doesn't exist —
        lets the endpoint answer a conditional request without loading the tree."""
        return db.scalar(select(Subject.content_version).where(Subject.slug == slug))

    def get_tracks(self, db: Session) -> List[TrackOut]:
        tracks = (
            db.query(Track)
            .options(
                selectinload(Track.subjects).selectinload(Subject.track),
                selectinload(Track.subjects)
                .selectinload(Subject.prerequisites)
                .selectinload(Prerequisite.prereq_subject),
                selectinload(Track.subjects)
                .selectinload(Subject.chapters)
                .selectinload(Chapter.topics),
            )
            .order_by(Track.position)
            .all()
        )
        return [
            TrackOut(
                id=t.id,
                slug=t.slug,
                title=t.title,
                description=t.description,
                kind=t.kind,
                position=t.position,
                subjects=[subject_summary(s) for s in t.subjects],
            )
            for t in tracks
        ]

    def get_subjects(
        self, db: Session, *, track_slug: Optional[str] = None
    ) -> List[SubjectSummary]:
        query = db.query(Subject).options(
            selectinload(Subject.track),
            selectinload(Subject.prerequisites).selectinload(Prerequisite.prereq_subject),
            selectinload(Subject.chapters).selectinload(Chapter.topics),
        )
        if track_slug:
            query = query.join(Track).filter(Track.slug == track_slug)
        subjects = query.order_by(Subject.position).all()
        return [subject_summary(s) for s in subjects]

    def get_subject_by_slug(self, db: Session, *, slug: str) -> Optional[SubjectDetail]:
        subject = (
            db.query(Subject)
            .options(
                selectinload(Subject.track),
                selectinload(Subject.prerequisites).selectinload(
                    Prerequisite.prereq_subject
                ),
                selectinload(Subject.resources),
                selectinload(Subject.chapters)
                .selectinload(Chapter.topics)
                .selectinload(Topic.subtopics),
                selectinload(Subject.chapters)
                .selectinload(Chapter.topics)
                .selectinload(Topic.resources),
            )
            .filter(Subject.slug == slug)
            .first()
        )
        if subject is None:
            return None
        return subject_detail(subject)

    def get_graph(self, db: Session) -> GraphOut:
        subjects = (
            db.query(Subject)
            .options(
                selectinload(Subject.track),
                selectinload(Subject.prerequisites).selectinload(
                    Prerequisite.prereq_subject
                ),
            )
            .order_by(Subject.position)
            .all()
        )
        nodes = [
            GraphNode(
                slug=s.slug,
                title=s.title,
                track_slug=s.track.slug if s.track else "",
                kind=s.track.kind if s.track else "",
            )
            for s in subjects
        ]
        edges = [
            GraphEdge(from_slug=s.slug, to_slug=p.prereq_subject.slug)
            for s in subjects
            for p in s.prerequisites
            if p.prereq_subject
        ]
        return GraphOut(nodes=nodes, edges=edges)


curriculum = CRUDCurriculum()
