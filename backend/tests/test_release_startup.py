"""Exercise the actual migration chain on private PostgreSQL schemas.

Use independent transactions so competing jobs see the committed release.
The normal fixture's ORM tables are not on these connections' search path.
"""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from uuid import uuid4

import pytest
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, func, inspect, select, text
from sqlalchemy.orm import Session
from sqlalchemy.schema import CreateSchema, DropSchema

import release
import seed_curriculum
from alembic import command
from app.db.session import engine
from app.models.curriculum import Prerequisite, Subject, Topic, Track
from app.models.progress import UserProgress
from app.models.user import User
from curriculum.spine import SUBJECTS, TRACKS
from release import migration_config, run_release
from seed_curriculum import ReleaseBlocked, install_curriculum


@pytest.fixture
def database():
    schema = f"test_release_{uuid4().hex}"
    with engine.begin() as connection:
        connection.execute(CreateSchema(schema))
    isolated = create_engine(engine.url, connect_args={"options": f"-c search_path={schema}"})
    try:
        with isolated.connect() as connection:
            assert connection.scalar(text("SELECT current_schema()")) == schema
        yield isolated
    finally:
        isolated.dispose()
        with engine.begin() as connection:
            connection.execute(DropSchema(schema, cascade=True))


def upgrade_to(database, revision):
    config = migration_config()
    with database.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, revision)


def test_startup_refuses_missing_schema_or_content_without_writing(database):
    with pytest.raises(ReleaseBlocked, match="Schema mismatch"):
        run_release(database, check=True)
    assert inspect(database).get_table_names() == []
    run_release(database)
    with pytest.raises(ReleaseBlocked, match="Curriculum missing"):
        run_release(database, check=True)
    with Session(database) as db:
        assert db.scalar(select(Track.id)) is None


def test_simultaneous_releases_migrate_and_seed_only_once(database, monkeypatch):
    upgrades = []
    upgrade = command.upgrade

    def record_upgrade(config, revision):
        upgrades.append(revision)
        upgrade(config, revision)

    monkeypatch.setattr(command, "upgrade", record_upgrade)
    barrier = Barrier(2, timeout=30)

    def start_job(*, check):
        barrier.wait()
        return run_release(database, seed=not check, check=check)

    with ThreadPoolExecutor(max_workers=2) as workers:
        jobs = [workers.submit(start_job, check=False) for _ in range(2)]
        assert sorted(job.result(timeout=90) for job in jobs) == [
            "Curriculum installed.",
            "Schema and curriculum verified.",
        ]
        checks = [workers.submit(start_job, check=True) for _ in range(2)]
        for check in checks:
            assert check.result(timeout=30) == "Schema and curriculum verified."

    assert upgrades == ["head"]
    with Session(database) as db:
        assert db.scalar(select(func.count(Track.id))) == len(TRACKS)
        assert db.scalar(select(func.count(Subject.id))) == len(SUBJECTS)
        assert db.scalar(select(func.count(Prerequisite.id))) == sum(
            len(item["prereqs"]) for item in SUBJECTS
        )
        content = seed_curriculum.load_content()
        assert db.scalar(select(func.count(Topic.id))) == sum(
            len(chapter["topics"])
            for item in SUBJECTS
            for chapter in content[item["slug"]]["chapters"]
        )


def test_upgrade_keeps_previous_writers_edits_and_progress(database):
    upgrade_to(database, "011")
    with Session(database) as db, db.begin():
        install_curriculum(db)
        subject = db.scalars(select(Subject).order_by(Subject.id)).first()
        topic = subject.chapters[0].topics[0]
        subject_id, topic_id = subject.id, topic.id
        topic.title = "Editor revision"
        subject.content_version = 8
        user = User(email="learner@example.test")
        db.add(user)
        db.flush()
        db.add(UserProgress(
            user_id=user.id, profile={}, completed_item_ids=[f"topic:{topic_id}"], version=7
        ))

    run_release(database)
    # A previous app version can still update titles without knowing about fts.
    with database.begin() as connection:
        connection.execute(
            text("UPDATE subject SET title = 'Calculus' WHERE id = :id"),
            {"id": subject_id},
        )
    run_release(database, seed=True)
    run_release(database, check=True)
    with Session(database) as db:
        assert db.get(Topic, topic_id).title == "Editor revision"
        subject = db.get(Subject, subject_id)
        assert (subject.title, subject.content_version) == ("Calculus", 8)
        assert db.scalar(text(
            "SELECT fts @@ plainto_tsquery('english', 'Calculus') FROM subject WHERE id = :id"
        ), {"id": subject_id})
        progress = db.scalars(select(UserProgress)).one()
        assert progress.completed_item_ids == [f"topic:{topic_id}"]
        assert progress.version == 7


def test_partial_seed_is_rejected_without_replacing_existing_rows(database):
    run_release(database)
    with Session(database) as db, db.begin():
        db.add(Track(title="Only track", slug="custom", kind="core"))
    with pytest.raises(ReleaseBlocked, match="Curriculum missing"):
        run_release(database, seed=True)
    with Session(database) as db:
        assert db.scalars(select(Track.slug)).all() == ["custom"]
        assert db.scalar(select(Subject.id)) is None


def test_failed_post_seed_verification_rolls_back_schema_and_content(database, monkeypatch):
    def reject_content(db):
        assert db.scalar(select(Topic.id)) is not None
        raise ReleaseBlocked("Injected seed failure")

    monkeypatch.setattr(seed_curriculum, "verify_curriculum", reject_content)
    with pytest.raises(ReleaseBlocked, match="Injected seed failure"):
        run_release(database, seed=True)
    assert inspect(database).get_table_names() == []


def test_duplicate_legacy_progress_stops_upgrade_without_deleting_rows(database):
    upgrade_to(database, "004")
    with database.begin() as connection:
        connection.execute(text("""INSERT INTO "user" (email) VALUES ('test@example.test')"""))
        connection.execute(text("""
            INSERT INTO user_progress
                (user_id, profile, completed_item_ids, weak_topic_ids, notes, quiz_scores)
            SELECT id, '{}', '[]', '[]', '{}', '{}' FROM "user" CROSS JOIN generate_series(1,2)
        """))
    with pytest.raises(ReleaseBlocked, match="Duplicate learner progress"):
        run_release(database)
    with database.connect() as connection:
        assert MigrationContext.configure(connection).get_current_revision() == "004"
        assert connection.scalar(text("SELECT count(*) FROM user_progress")) == 2


def test_replica_is_read_only(database, monkeypatch):
    run_release(database)

    def check_transaction(db):
        assert db.scalar(text("SHOW transaction_read_only")) == "on"

    monkeypatch.setattr(release, "verify_curriculum", check_transaction)
    run_release(database, check=True)
