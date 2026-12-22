"""Background maintenance jobs.

Purges data that would otherwise accumulate forever: expired auth tokens, stale
guest accounts, and soft-deleted users past their GDPR grace window (C4). Each job
is independent — one failing never blocks the others — and the whole run is
idempotent, so it is safe to invoke from APScheduler (see ``scheduler.py``) or as a
one-shot cron target:

    python -m app.services.maintenance
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

import structlog
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.crud.email_token import email_token as email_token_crud
from app.crud.oauth_exchange import oauth_exchange as oauth_exchange_crud
from app.crud.refresh_token import refresh_token as refresh_token_crud
from app.models.ai_usage import AiUsage
from app.models.progress import UserProgress
from app.models.user import User

logger = structlog.get_logger("maintenance")


def purge_old_ai_usage(db: Session) -> int:
    """Optionally expire old daily counts. Always preserve today's quota."""
    days = settings.AI_USAGE_RETENTION_DAYS
    if days <= 0:
        return 0
    cutoff = datetime.now(timezone.utc).date() - timedelta(days=days)
    count = db.query(AiUsage).filter(AiUsage.day <= cutoff).delete(synchronize_session=False)
    db.commit()
    return count


def purge_stale_guests(db: Session, *, days: int | None = None) -> int:
    """Delete guest accounts with no activity for ``days``. Last activity is the
    most recent of the account's ``updated_at`` and its progress row's
    ``updated_at`` (a returning guest keeps studying against the same progress
    row), so active guests are never collected. Child rows cascade at the DB level.
    """
    days = settings.GUEST_RETENTION_DAYS if days is None else days
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    last_activity = func.greatest(
        User.updated_at, func.coalesce(UserProgress.updated_at, User.created_at)
    )
    stale_ids = [
        row[0]
        for row in (
            db.query(User.id)
            .outerjoin(UserProgress, UserProgress.user_id == User.id)
            .filter(
                User.is_guest.is_(True),
                User.deleted_at.is_(None),
                last_activity < cutoff,
            )
            .all()
        )
    ]
    return _delete_users_by_id(db, stale_ids)


def purge_soft_deleted_users(db: Session, *, grace_days: int | None = None) -> int:
    """Hard-purge accounts soft-deleted (C4) more than ``grace_days`` ago."""
    grace_days = settings.DELETED_USER_GRACE_DAYS if grace_days is None else grace_days
    cutoff = datetime.now(timezone.utc) - timedelta(days=grace_days)
    stale_ids = [
        row[0]
        for row in (
            db.query(User.id)
            .filter(User.deleted_at.isnot(None), User.deleted_at < cutoff)
            .all()
        )
    ]
    return _delete_users_by_id(db, stale_ids)


def _delete_users_by_id(db: Session, ids: list[int]) -> int:
    """Delete users (and their cascaded rows) per-id via the ORM so ORM-level
    cascades fire alongside the DB-level ``ondelete=CASCADE``."""
    if not ids:
        return 0
    count = 0
    for user_obj in db.query(User).filter(User.id.in_(ids)).all():
        db.delete(user_obj)
        count += 1
    db.commit()
    return count


# Each entry: (label, callable(db) -> rows-affected).
_JOBS = (
    ("email_tokens", lambda db: email_token_crud.purge_expired(db)),
    ("oauth_codes", lambda db: oauth_exchange_crud.purge_expired(db)),
    ("refresh_tokens", lambda db: refresh_token_crud.purge_expired(db)),
    ("ai_usage", purge_old_ai_usage),
    ("stale_guests", purge_stale_guests),
    ("soft_deleted_users", purge_soft_deleted_users),
)


def run_maintenance(db: Session) -> dict[str, int]:
    """Run every purge job, isolating failures. Returns a label→count map; a failed
    job is recorded as ``-1`` and logged, and the session is rolled back so the next
    job starts clean."""
    results: dict[str, int] = {}
    for label, job in _JOBS:
        try:
            results[label] = job(db)
        except Exception as exc:  # noqa: BLE001 - one job must not sink the rest
            db.rollback()
            results[label] = -1
            logger.error("maintenance_job_failed", job=label, error_type=type(exc).__name__)
    logger.info("maintenance_run_complete", **results)
    return results


def main() -> None:
    """One-shot entry point for a cron target."""
    from app.db.session import SessionLocal

    db = SessionLocal()
    try:
        run_maintenance(db)
    finally:
        db.close()


if __name__ == "__main__":
    main()
