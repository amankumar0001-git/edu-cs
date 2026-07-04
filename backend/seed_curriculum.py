#!/usr/bin/env python3
"""Seed the curriculum tables from the spine + generated content.

Idempotent: wipes existing curriculum rows (tracks cascade to everything) and
re-inserts. Content lives in curriculum/content.json keyed by subject slug;
subjects missing content are seeded with metadata only.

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


def wipe(db) -> None:
    # Deleting tracks cascades (FK ondelete=CASCADE) to subjects -> chapters ->
    # topics -> subtopics/resources, and subjects -> prerequisites.
    db.query(Track).delete()
    db.commit()


def seed() -> None:
    errors = validate_spine()
    if errors:
        print("SPINE INVALID:")
        for e in errors:
            print("  -", e)
        sys.exit(1)

    content = load_content()
    db = SessionLocal()
    try:
        wipe(db)

        # Tracks
        track_by_slug = {}
        for pos, t in enumerate(TRACKS):
            track = Track(
                slug=t["slug"],
                title=t["title"],
                description=t.get("description"),
                kind=t["kind"],
                position=pos,
            )
            db.add(track)
            track_by_slug[t["slug"]] = track
        db.flush()

        # Subjects (+ nested content)
        subject_by_slug = {}
        for pos, s in enumerate(SUBJECTS):
            c = content.get(s["slug"], {})
            subject = Subject(
                slug=s["slug"],
                code=s.get("code"),
                title=s["title"],
                description=c.get("description"),
                track_id=track_by_slug[s["track"]].id,
                difficulty=s.get("difficulty", 1),
                est_hours=s.get("est_hours"),
                position=pos,
                textbooks=c.get("textbooks", []),
                concepts=c.get("concepts", []),
                outcomes=c.get("outcomes", []),
                prerequisites_note=c.get("prerequisites_note", []),
                practice_focus=c.get("practice_focus", []),
                pitfalls=c.get("pitfalls", []),
                project_ideas=c.get("project_ideas", []),
                ai_world_connection=c.get("ai_world_connection", []),
            )
            db.add(subject)
            db.flush()
            subject_by_slug[s["slug"]] = subject

            # Subject-level resources
            for rpos, r in enumerate(c.get("resources", [])):
                db.add(
                    Resource(
                        subject_id=subject.id,
                        name=r["name"],
                        url=r.get("url"),
                        type=r.get("type", "course"),
                        position=rpos,
                    )
                )

            # Chapters -> topics -> subtopics/resources
            for ch_pos, ch in enumerate(c.get("chapters", [])):
                chapter = Chapter(
                    subject_id=subject.id,
                    title=ch["title"],
                    summary=ch.get("summary"),
                    position=ch_pos,
                )
                db.add(chapter)
                db.flush()
                for tp_pos, tp in enumerate(ch.get("topics", [])):
                    topic = Topic(
                        chapter_id=chapter.id,
                        title=tp["title"],
                        importance=tp.get("importance", "medium"),
                        notes=tp.get("notes"),
                        position=tp_pos,
                    )
                    db.add(topic)
                    db.flush()
                    for st_pos, st in enumerate(tp.get("subtopics", [])):
                        db.add(
                            Subtopic(
                                topic_id=topic.id,
                                title=st["title"],
                                notes=st.get("notes"),
                                position=st_pos,
                            )
                        )
                    for r_pos, r in enumerate(tp.get("resources", [])):
                        db.add(
                            Resource(
                                topic_id=topic.id,
                                name=r["name"],
                                url=r.get("url"),
                                type=r.get("type", "course"),
                                position=r_pos,
                            )
                        )
        db.flush()

        # Prerequisite edges (by slug)
        edge_count = 0
        for s in SUBJECTS:
            for prereq_slug in s["prereqs"]:
                db.add(
                    Prerequisite(
                        subject_id=subject_by_slug[s["slug"]].id,
                        prereq_subject_id=subject_by_slug[prereq_slug].id,
                    )
                )
                edge_count += 1

        db.commit()

        n_chapters = db.query(Chapter).count()
        n_topics = db.query(Topic).count()
        n_subtopics = db.query(Subtopic).count()
        n_resources = db.query(Resource).count()
        print(
            f"Seeded {len(TRACKS)} tracks, {len(SUBJECTS)} subjects, "
            f"{n_chapters} chapters, {n_topics} topics, {n_subtopics} subtopics, "
            f"{n_resources} resources, {edge_count} prerequisite edges."
        )
        with_content = sum(1 for s in SUBJECTS if s["slug"] in content)
        print(f"Subjects with authored content: {with_content}/{len(SUBJECTS)}")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
