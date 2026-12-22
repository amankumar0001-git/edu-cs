"""In-process APScheduler that periodically runs the maintenance jobs.

Every gunicorn worker / replica starts its own scheduler, so each tick is guarded
by a Postgres advisory lock — only the worker that wins the lock runs the purge;
the rest skip. This keeps the deploy single-file (no separate cron/worker service)
while staying correct across N workers. Disabled unless ``SCHEDULER_ENABLED=true``.
"""
from __future__ import annotations

import structlog
from apscheduler.schedulers.background import BackgroundScheduler
from sqlalchemy import text

from app.core.config import settings
from app.db.session import SessionLocal
from app.services.maintenance import run_maintenance

logger = structlog.get_logger("scheduler")

# Stable arbitrary key identifying the maintenance advisory lock.
_MAINTENANCE_LOCK_KEY = 4820241

_scheduler: BackgroundScheduler | None = None


def _run_guarded() -> None:
    """Run maintenance only if we win the advisory lock (one worker at a time)."""
    db = SessionLocal()
    try:
        got = db.execute(
            text("SELECT pg_try_advisory_lock(:k)"), {"k": _MAINTENANCE_LOCK_KEY}
        ).scalar()
        if not got:
            logger.debug("maintenance_skipped_lock_held")
            return
        try:
            run_maintenance(db)
        finally:
            db.execute(
                text("SELECT pg_advisory_unlock(:k)"), {"k": _MAINTENANCE_LOCK_KEY}
            )
            db.commit()
    except Exception as exc:  # noqa: BLE001 - a bad tick must not kill the worker
        logger.error("scheduler_tick_failed", error_type=type(exc).__name__)
    finally:
        db.close()


def start_scheduler() -> None:
    global _scheduler
    if not settings.SCHEDULER_ENABLED or _scheduler is not None:
        return
    sched = BackgroundScheduler(daemon=True)
    sched.add_job(
        _run_guarded,
        "interval",
        minutes=settings.MAINTENANCE_INTERVAL_MINUTES,
        id="maintenance",
        coalesce=True,
        max_instances=1,
    )
    sched.start()
    _scheduler = sched
    logger.info(
        "scheduler_started", interval_minutes=settings.MAINTENANCE_INTERVAL_MINUTES
    )


def stop_scheduler() -> None:
    global _scheduler
    if _scheduler is not None:
        _scheduler.shutdown(wait=False)
        _scheduler = None
        logger.info("scheduler_stopped")
