"""Curriculum content upsert for the admin API (H11).

Reconciles one subject's authored content (metadata + chapters/topics/subtopics/
resources) in place, matching existing rows by NATURAL KEY so integer ids are
PRESERVED — learner progress keys on `topic:<id>`, so churning ids would orphan
everyone's progress. This mirrors seed_curriculum.py's reconciliation (kept
separate so editing the seed script and the admin path stay decoupled).
"""
from typing import Any, Callable, Dict, List

from sqlalchemy.orm import Session

from app.models.curriculum import Chapter, Resource, Subject, Subtopic, Topic

# JSON metadata fields carried on Subject (all list-valued).
_SUBJECT_LIST_FIELDS = (
    "textbooks",
    "concepts",
    "outcomes",
    "prerequisites_note",
    "practice_focus",
    "pitfalls",
    "project_ideas",
    "ai_world_connection",
)


def _reconcile(
    db: Session,
    existing_rows: list,
    incoming: list,
    *,
    key_in: Callable[[Any], Any],
    key_row: Callable[[Any], Any],
    make: Callable[[], Any],
    apply: Callable[[Any, Any, int], None],
) -> list:
    """Match incoming items to existing rows by a natural key: update in place
    (ids preserved), insert new, prune the rest. Returns (row, item) pairs."""
    index: Dict[Any, Any] = {}
    for row in existing_rows:
        index.setdefault(key_row(row), row)
    seen = set()
    pairs = []
    for pos, item in enumerate(incoming):
        k = key_in(item)
        row = index.get(k)
        if row is None:
            row = make()
            db.add(row)
        apply(row, item, pos)
        db.flush()
        seen.add(k)
        pairs.append((row, item))
    for k, row in index.items():
        if k not in seen:
            db.delete(row)
    return pairs


def _reconcile_resources(db: Session, incoming: list, *, subject_id, topic_id) -> None:
    existing = (
        db.query(Resource)
        .filter(
            Resource.subject_id == subject_id
            if subject_id is not None
            else Resource.topic_id == topic_id
        )
        .all()
    )

    def apply(row: Resource, r: dict, pos: int) -> None:
        row.name = r["name"]
        row.url = r.get("url")
        row.type = r.get("type", "course")
        row.position = pos

    _reconcile(
        db,
        existing,
        incoming,
        key_in=lambda r: (r["name"], r.get("url")),
        key_row=lambda r: (r.name, r.url),
        make=lambda: Resource(subject_id=subject_id, topic_id=topic_id),
        apply=apply,
    )


def _apply_chapter(row: Chapter, ch: dict, pos: int) -> None:
    row.title = ch["title"]
    row.summary = ch.get("summary")
    row.position = pos


def _apply_topic(row: Topic, tp: dict, pos: int) -> None:
    row.title = tp["title"]
    row.importance = tp.get("importance", "medium")
    row.notes = tp.get("notes")
    row.position = pos


def _apply_subtopic(row: Subtopic, st: dict, pos: int) -> None:
    row.title = st["title"]
    row.notes = st.get("notes")
    row.position = pos


def upsert_subject_content(db: Session, subject: Subject, content: Dict[str, Any]) -> Subject:
    """Apply `content` (a content.json-shaped dict) to `subject`, reconciling the
    whole tree in place, then bump content_version and commit."""
    if "description" in content:
        subject.description = content["description"]
    for field in _SUBJECT_LIST_FIELDS:
        if field in content:
            setattr(subject, field, content[field] or [])
    db.flush()

    _reconcile_resources(db, content.get("resources", []), subject_id=subject.id, topic_id=None)

    chapters: List[dict] = content.get("chapters", [])
    for ch_row, ch in _reconcile(
        db,
        db.query(Chapter).filter(Chapter.subject_id == subject.id).all(),
        chapters,
        key_in=lambda ch: ch["title"],
        key_row=lambda r: r.title,
        make=lambda subject_id=subject.id: Chapter(subject_id=subject_id),
        apply=_apply_chapter,
    ):
        for tp_row, tp in _reconcile(
            db,
            db.query(Topic).filter(Topic.chapter_id == ch_row.id).all(),
            ch.get("topics", []),
            key_in=lambda tp: tp["title"],
            key_row=lambda r: r.title,
            make=lambda chapter_id=ch_row.id: Topic(chapter_id=chapter_id),
            apply=_apply_topic,
        ):
            _reconcile(
                db,
                db.query(Subtopic).filter(Subtopic.topic_id == tp_row.id).all(),
                tp.get("subtopics", []),
                key_in=lambda st: st["title"],
                key_row=lambda r: r.title,
                make=lambda topic_id=tp_row.id: Subtopic(topic_id=topic_id),
                apply=_apply_subtopic,
            )
            _reconcile_resources(db, tp.get("resources", []), subject_id=None, topic_id=tp_row.id)

    subject.content_version = (subject.content_version or 1) + 1
    db.add(subject)
    db.commit()
    db.refresh(subject)
    return subject
