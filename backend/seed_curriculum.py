#!/usr/bin/env python3
"""Seed / reconcile the curriculum tables from the spine + generated content.

Idempotent by NATURAL KEY (not wipe-and-recreate): tracks/subjects match on slug,
chapters on (subject, title), topics on (chapter, title), subtopics on
(topic, title), resources on (parent, name, url). Matched rows are updated in
place so their integer ids are PRESERVED — critical because user progress keys on
`topic:<id>`, so churning ids would orphan every learner's progress. Rows no
longer present in the content are pruned (logged).

Content lives in curriculum/content.json keyed by subject slug; subjects missing
content are seeded with metadata only.

Usage:  python seed_curriculum.py
"""
import html
import json
import os
import sys

from app.db.session import SessionLocal
from app.models.curriculum import (
    Chapter,
    Prerequisite,
    Resource,
    Subject,
    Subtopic,
    Topic,
    Track,
)
from curriculum.spine import SUBJECTS, TRACKS, validate_spine

CONTENT_PATH = os.path.join(os.path.dirname(__file__), "curriculum", "content.json")


def _unescape(obj):
    """Recursively decode HTML entities (&amp; &lt; &gt; ...) the LLM emitted,
    so the text renders correctly instead of showing raw entities."""
    if isinstance(obj, str):
        return html.unescape(obj)
    if isinstance(obj, list):
        return [_unescape(x) for x in obj]
    if isinstance(obj, dict):
        return {k: _unescape(v) for k, v in obj.items()}
    return obj


def load_content() -> dict:
    if not os.path.exists(CONTENT_PATH):
        print(f"WARNING: {CONTENT_PATH} not found — seeding metadata only.")
        return {}
    with open(CONTENT_PATH, "r", encoding="utf-8") as fh:
        return _unescape(json.load(fh))


class _Stats:
    def __init__(self) -> None:
        self.created = 0
        self.updated = 0
        self.pruned = 0
        self.pruned_topics = 0


def _reconcile(db, existing_rows, incoming, *, key_in, key_row, make, apply, stats, is_topic=False):
    """Match incoming items against existing rows by a natural key, updating in
    place (preserving ids), inserting new ones, and pruning the rest. Returns the
    list of (row, incoming_item) pairs in incoming order."""
    index = {}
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
            stats.created += 1
        else:
            stats.updated += 1
        apply(row, item, pos)
        db.flush()
        seen.add(k)
        pairs.append((row, item))
    for k, row in index.items():
        if k not in seen:
            db.delete(row)
            stats.pruned += 1
            if is_topic:
                stats.pruned_topics += 1
    return pairs


def _apply_subject(row, s, content, track_id, pos):
    c = content.get(s["slug"], {})
    row.slug = s["slug"]
    row.code = s.get("code")
    row.title = s["title"]
    row.description = c.get("description")
    row.track_id = track_id
    row.difficulty = s.get("difficulty", 1)
    row.est_hours = s.get("est_hours")
    row.position = pos
    row.textbooks = c.get("textbooks", [])
    row.concepts = c.get("concepts", [])
    row.outcomes = c.get("outcomes", [])
    row.prerequisites_note = c.get("prerequisites_note", [])
    row.practice_focus = c.get("practice_focus", [])
    row.pitfalls = c.get("pitfalls", [])
    row.project_ideas = c.get("project_ideas", [])
    row.ai_world_connection = c.get("ai_world_connection", [])


def _reconcile_resources(db, incoming, *, subject_id, topic_id, stats):
    existing = (
        db.query(Resource)
        .filter(
            Resource.subject_id == subject_id
            if subject_id is not None
            else Resource.topic_id == topic_id
        )
        .all()
    )
    _reconcile(
        db,
        existing,
        incoming,
        key_in=lambda r: (r["name"], r.get("url")),
        key_row=lambda r: (r.name, r.url),
        make=lambda: Resource(subject_id=subject_id, topic_id=topic_id),
        apply=lambda row, r, pos: _apply_resource(row, r, pos),
        stats=stats,
    )


def _apply_resource(row, r, pos):
    row.name = r["name"]
    row.url = r.get("url")
    row.type = r.get("type", "course")
    row.position = pos


def seed() -> None:
    errors = validate_spine()
    if errors:
        print("SPINE INVALID:")
        for e in errors:
            print("  -", e)
        sys.exit(1)

    content = load_content()
    stats = _Stats()
    db = SessionLocal()
    try:
        # ---- Tracks (by slug) ----
        track_by_slug = {}

        def apply_track(row, t, pos):
            row.slug = t["slug"]
            row.title = t["title"]
            row.description = t.get("description")
            row.kind = t["kind"]
            row.position = pos

        for row, t in _reconcile(
            db,
            db.query(Track).all(),
            TRACKS,
            key_in=lambda t: t["slug"],
            key_row=lambda r: r.slug,
            make=Track,
            apply=apply_track,
            stats=stats,
        ):
            track_by_slug[t["slug"]] = row

        # ---- Subjects (by slug) ----
        subject_by_slug = {}
        for row, s in _reconcile(
            db,
            db.query(Subject).all(),
            SUBJECTS,
            key_in=lambda s: s["slug"],
            key_row=lambda r: r.slug,
            make=Subject,
            apply=lambda row, s, pos: _apply_subject(
                row, s, content, track_by_slug[s["track"]].id, pos
            ),
            stats=stats,
        ):
            subject_by_slug[s["slug"]] = row
            c = content.get(s["slug"], {})

            # Subject-level resources
            _reconcile_resources(db, c.get("resources", []), subject_id=row.id, topic_id=None, stats=stats)

            # Chapters (by title within the subject)
            for ch_row, ch in _reconcile(
                db,
                db.query(Chapter).filter(Chapter.subject_id == row.id).all(),
                c.get("chapters", []),
                key_in=lambda ch: ch["title"],
                key_row=lambda r: r.title,
                make=lambda subject_id=row.id: Chapter(subject_id=subject_id),
                apply=lambda r, ch, pos: _apply_chapter(r, ch, pos),
                stats=stats,
            ):
                # Topics (by title within the chapter) — id-stable for progress
                for tp_row, tp in _reconcile(
                    db,
                    db.query(Topic).filter(Topic.chapter_id == ch_row.id).all(),
                    ch.get("topics", []),
                    key_in=lambda tp: tp["title"],
                    key_row=lambda r: r.title,
                    make=lambda chapter_id=ch_row.id: Topic(chapter_id=chapter_id),
                    apply=lambda r, tp, pos: _apply_topic(r, tp, pos),
                    stats=stats,
                    is_topic=True,
                ):
                    # Subtopics (by title within the topic)
                    _reconcile(
                        db,
                        db.query(Subtopic).filter(Subtopic.topic_id == tp_row.id).all(),
                        tp.get("subtopics", []),
                        key_in=lambda st: st["title"],
                        key_row=lambda r: r.title,
                        make=lambda topic_id=tp_row.id: Subtopic(topic_id=topic_id),
                        apply=lambda r, st, pos: _apply_subtopic(r, st, pos),
                        stats=stats,
                    )
                    # Topic-level resources
                    _reconcile_resources(
                        db, tp.get("resources", []), subject_id=None, topic_id=tp_row.id, stats=stats
                    )

        db.flush()

        # ---- Prerequisite edges (by (subject_id, prereq_subject_id)) ----
        incoming_edges = [
            (subject_by_slug[s["slug"]].id, subject_by_slug[p].id)
            for s in SUBJECTS
            for p in s["prereqs"]
        ]
        _reconcile(
            db,
            db.query(Prerequisite).all(),
            incoming_edges,
            key_in=lambda e: e,
            key_row=lambda r: (r.subject_id, r.prereq_subject_id),
            make=Prerequisite,
            apply=lambda row, e, pos: _apply_edge(row, e),
            stats=stats,
        )

        db.commit()

        n_chapters = db.query(Chapter).count()
        n_topics = db.query(Topic).count()
        n_subtopics = db.query(Subtopic).count()
        n_resources = db.query(Resource).count()
        print(
            f"Reconciled {len(TRACKS)} tracks, {len(SUBJECTS)} subjects, "
            f"{n_chapters} chapters, {n_topics} topics, {n_subtopics} subtopics, "
            f"{n_resources} resources, {len(incoming_edges)} prerequisite edges."
        )
        print(
            f"  created={stats.created} updated={stats.updated} pruned={stats.pruned}"
        )
        if stats.pruned_topics:
            print(
                f"  WARNING: pruned {stats.pruned_topics} topic(s) removed from content — "
                f"any user progress on those topics is now orphaned."
            )
        with_content = sum(1 for s in SUBJECTS if s["slug"] in content)
        print(f"Subjects with authored content: {with_content}/{len(SUBJECTS)}")
    finally:
        db.close()


def _apply_chapter(row, ch, pos):
    row.title = ch["title"]
    row.summary = ch.get("summary")
    row.position = pos


def _apply_topic(row, tp, pos):
    row.title = tp["title"]
    row.importance = tp.get("importance", "medium")
    row.notes = tp.get("notes")
    row.position = pos


def _apply_subtopic(row, st, pos):
    row.title = st["title"]
    row.notes = st.get("notes")
    row.position = pos


def _apply_edge(row, e):
    row.subject_id = e[0]
    row.prereq_subject_id = e[1]


if __name__ == "__main__":
    seed()
