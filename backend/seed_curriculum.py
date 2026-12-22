#!/usr/bin/env python3
"""Install the bundled curriculum on an empty, migrated database.

Existing learning content belongs to the editors and students. A repeated seed
validates it without replacing rows or changing the IDs used by progress.
"""
import html
import json
from pathlib import Path

from sqlalchemy import select, text
from sqlalchemy.orm import Session, aliased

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
from app.models.progress import UserProgress
from app.services.content import validate_content_titles
from curriculum.spine import SUBJECTS, TRACKS, validate_spine

CONTENT_PATH = Path(__file__).resolve().parent / "curriculum" / "content.json"


class ReleaseBlocked(RuntimeError):
    """An operator-facing condition with a safe, fixed diagnostic."""


def _unescape(obj):
    """Decode HTML entities in authored text before loading it."""
    if isinstance(obj, str):
        return html.unescape(obj)
    if isinstance(obj, list):
        return [_unescape(item) for item in obj]
    if isinstance(obj, dict):
        return {key: _unescape(value) for key, value in obj.items()}
    return obj


def load_content() -> dict:
    if validate_spine():
        raise ValueError("Invalid curriculum spine.")
    content = _unescape(json.loads(CONTENT_PATH.read_text(encoding="utf-8")))
    for subject in SUBJECTS:
        entry = content.get(subject["slug"], {})
        validate_content_titles(entry)
        if not any(chapter.get("topics") for chapter in entry.get("chapters", [])):
            raise ValueError("Every bundled subject must contain at least one topic.")
    return content


def verify_curriculum(db: Session) -> None:
    """Check the required spine while allowing edits and extra learning material."""
    available = set(
        db.execute(
            select(Subject.slug, Track.slug)
            .join(Track, Subject.track_id == Track.id)
            .join(Chapter, Chapter.subject_id == Subject.id)
            .join(Topic, Topic.chapter_id == Chapter.id)
            .distinct()
        )
    )
    if any((subject["slug"], subject["track"]) not in available for subject in SUBJECTS):
        raise ReleaseBlocked("Curriculum missing or incomplete. Check the initial seed and subjects.")

    parent = aliased(Subject)
    edges = set(
        db.execute(
            select(Subject.slug, parent.slug)
            .select_from(Prerequisite)
            .join(Subject, Subject.id == Prerequisite.subject_id)
            .join(parent, parent.id == Prerequisite.prereq_subject_id)
        )
    )
    for subject in SUBJECTS:
        if any((subject["slug"], slug) not in edges for slug in subject["prereqs"]):
            raise ReleaseBlocked("Curriculum prerequisite graph is incomplete. Review before retrying.")


def _resources(items: list) -> list[Resource]:
    return [
        Resource(
            name=item["name"],
            url=item.get("url"),
            type=item.get("type", "course"),
            position=position,
        )
        for position, item in enumerate(items)
    ]


def _chapters(items: list) -> list[Chapter]:
    chapters = []
    for position, item in enumerate(items):
        chapter = Chapter(title=item["title"], summary=item.get("summary"), position=position)
        for index, entry in enumerate(item.get("topics", [])):
            chapter.topics.append(
                Topic(
                    title=entry["title"],
                    importance=entry.get("importance", "medium"),
                    notes=entry.get("notes"),
                    position=index,
                    resources=_resources(entry.get("resources", [])),
                    subtopics=[
                        Subtopic(title=sub["title"], notes=sub.get("notes"), position=i)
                        for i, sub in enumerate(entry.get("subtopics", []))
                    ],
                )
            )
        chapters.append(chapter)
    return chapters


def install_curriculum(db: Session) -> bool:
    """Serialize standalone and release seeds. The caller owns the transaction."""
    db.execute(text("SET LOCAL lock_timeout = '60s'"))
    db.execute(text("LOCK TABLE track IN SHARE ROW EXCLUSIVE MODE"))
    if db.scalar(select(Track.id).limit(1)) is not None:
        verify_curriculum(db)
        return False
    if db.scalar(select(UserProgress.id).limit(1)) is not None:
        raise ReleaseBlocked("Existing learner progress requires a reviewed curriculum restore.")

    content = load_content()
    tracks = {
        track["slug"]: Track(
            slug=track["slug"],
            title=track["title"],
            description=track.get("description"),
            kind=track["kind"],
            position=position,
        )
        for position, track in enumerate(TRACKS)
    }
    db.add_all(tracks.values())
    subjects = {}
    for position, item in enumerate(SUBJECTS):
        slug = item["slug"]
        entry = content[slug]
        subject = Subject(
            slug=slug,
            code=item.get("code"),
            title=item["title"],
            track=tracks[item["track"]],
            difficulty=item.get("difficulty", 1),
            est_hours=item.get("est_hours"),
            position=position,
            description=entry.get("description"),
            textbooks=entry.get("textbooks", []),
            concepts=entry.get("concepts", []),
            outcomes=entry.get("outcomes", []),
            prerequisites_note=entry.get("prerequisites_note", []),
            practice_focus=entry.get("practice_focus", []),
            pitfalls=entry.get("pitfalls", []),
            project_ideas=entry.get("project_ideas", []),
            ai_world_connection=entry.get("ai_world_connection", []),
            resources=_resources(entry.get("resources", [])),
            chapters=_chapters(entry["chapters"]),
        )
        subjects[slug] = subject
        db.add(subject)

    for item in SUBJECTS:
        for slug in item["prereqs"]:
            db.add(Prerequisite(subject=subjects[item["slug"]], prereq_subject=subjects[slug]))
    db.flush()
    verify_curriculum(db)
    return True


def seed() -> None:
    with SessionLocal.begin() as db:
        installed = install_curriculum(db)
    print("Curriculum installed." if installed else "Existing curriculum verified.")


if __name__ == "__main__":
    seed()
