"""Run one serialized PostgreSQL release, or check an API replica before serving."""

import argparse
import sys
from pathlib import Path

from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import Engine, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from alembic import command
from app.db.session import engine
from seed_curriculum import ReleaseBlocked, install_curriculum, verify_curriculum

ROOT = Path(__file__).resolve().parent


def migration_config() -> Config:
    config = Config(str(ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(ROOT / "alembic").replace("%", "%%"))
    return config


def run_release(database: Engine, *, seed: bool = False, check: bool = False) -> str:
    """Join migration and initial content writes in a single transaction."""
    if check and seed:
        raise ValueError("A startup check cannot seed the database.")
    config = migration_config()
    head = ScriptDirectory.from_config(config).get_current_head()
    if head is None:
        raise ReleaseBlocked("The release contains no migrations.")
    with database.begin() as connection:
        if check:
            connection.execute(text("SET TRANSACTION READ ONLY"))
            connection.execute(text("SET LOCAL statement_timeout = '10s'"))
        else:
            # The second release must read the revision *after* the first commits.
            connection.execute(text("SET LOCAL lock_timeout = '60s'"))
            connection.execute(
                text("SELECT pg_advisory_xact_lock(hashtext('lattice.release'))")
            )
        migration = MigrationContext.configure(connection)
        if migration.get_current_revision() != head:
            if check:
                raise ReleaseBlocked("Schema mismatch. Run the release job before starting the API.")
            config.attributes["connection"] = connection
            try:
                command.upgrade(config, "head")
            except IntegrityError as exc:
                if getattr(getattr(exc.orig, "diag", None), "constraint_name", None) == "uq_user_progress_user_id":
                    raise ReleaseBlocked("Duplicate learner progress requires manual reconciliation.") from exc
                raise
            if migration.get_current_revision() != head:
                raise ReleaseBlocked("Migration did not reach the release revision.")
        if seed or check:
            with Session(bind=connection) as db:
                if seed:
                    installed = install_curriculum(db)
                    if installed:
                        return "Curriculum installed."
                else:
                    verify_curriculum(db)
            return "Schema and curriculum verified."
    return "Schema up to date."


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--seed", action="store_true", help="Install content on a fresh database")
    action.add_argument("--check", action="store_true", help="Read-only schema and curriculum check")
    args = parser.parse_args()
    try:
        print(run_release(engine, seed=args.seed, check=args.check))
    except ReleaseBlocked as exc:
        print(f"Release blocked: {exc}", file=sys.stderr)
        return 1
    except Exception as exc:
        # Database exceptions can contain connection details and student data.
        print(f"Release failed ({type(exc).__name__}). Check database access and migrations.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
