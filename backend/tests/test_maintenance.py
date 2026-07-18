"""Tests for the background maintenance jobs (token/guest purge, GDPR hard-purge)."""
import secrets
from datetime import datetime, timedelta, timezone

from app.crud.refresh_token import refresh_token as refresh_token_crud
from app.models.progress import UserProgress
from app.models.refresh_token import RefreshToken
from app.models.user import User
from app.services.maintenance import (
    purge_soft_deleted_users,
    purge_stale_guests,
    run_maintenance,
)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _mk_user(db, *, is_guest=False, age_days=0, deleted_days_ago=None) -> User:
    ts = _now() - timedelta(days=age_days)
    u = User(
        email=f"u-{secrets.token_hex(6)}@x.local",
        hashed_password=None,
        is_guest=is_guest,
        created_at=ts,
        updated_at=ts,
        deleted_at=(_now() - timedelta(days=deleted_days_ago)) if deleted_days_ago is not None else None,
    )
    db.add(u)
    db.commit()
    db.refresh(u)
    return u


def _add_progress(db, user_id: int, *, updated_days_ago: int) -> None:
    ts = _now() - timedelta(days=updated_days_ago)
    db.add(UserProgress(user_id=user_id, profile={}, created_at=ts, updated_at=ts))
    db.commit()


class TestPurgeStaleGuests:
    def test_old_inactive_guest_is_purged(self, db_session):
        u = _mk_user(db_session, is_guest=True, age_days=40)
        assert purge_stale_guests(db_session, days=30) == 1
        assert db_session.get(User, u.id) is None

    def test_recent_guest_is_kept(self, db_session):
        u = _mk_user(db_session, is_guest=True, age_days=5)
        assert purge_stale_guests(db_session, days=30) == 0
        assert db_session.get(User, u.id) is not None

    def test_old_guest_with_recent_progress_is_kept(self, db_session):
        # A returning guest keeps studying against the same progress row.
        u = _mk_user(db_session, is_guest=True, age_days=90)
        _add_progress(db_session, u.id, updated_days_ago=2)
        assert purge_stale_guests(db_session, days=30) == 0
        assert db_session.get(User, u.id) is not None

    def test_old_non_guest_is_never_touched(self, db_session):
        u = _mk_user(db_session, is_guest=False, age_days=400)
        assert purge_stale_guests(db_session, days=30) == 0
        assert db_session.get(User, u.id) is not None

    def test_progress_cascades_when_guest_purged(self, db_session):
        u = _mk_user(db_session, is_guest=True, age_days=90)
        _add_progress(db_session, u.id, updated_days_ago=90)
        assert purge_stale_guests(db_session, days=30) == 1
        assert (
            db_session.query(UserProgress).filter_by(user_id=u.id).first() is None
        )


class TestPurgeSoftDeletedUsers:
    def test_expired_grace_is_purged(self, db_session):
        u = _mk_user(db_session, deleted_days_ago=40)
        assert purge_soft_deleted_users(db_session, grace_days=30) == 1
        assert db_session.get(User, u.id) is None

    def test_within_grace_is_kept(self, db_session):
        u = _mk_user(db_session, deleted_days_ago=5)
        assert purge_soft_deleted_users(db_session, grace_days=30) == 0
        assert db_session.get(User, u.id) is not None

    def test_active_user_is_kept(self, db_session):
        u = _mk_user(db_session)  # deleted_at is None
        assert purge_soft_deleted_users(db_session, grace_days=30) == 0
        assert db_session.get(User, u.id) is not None


class TestPurgeExpiredRefreshTokens:
    def test_expired_removed_unexpired_kept(self, db_session):
        u = _mk_user(db_session)
        past = RefreshToken(
            user_id=u.id, token_hash=secrets.token_hex(16),
            expires_at=_now() - timedelta(days=1), revoked=False, family_id=1,
        )
        future = RefreshToken(
            user_id=u.id, token_hash=secrets.token_hex(16),
            expires_at=_now() + timedelta(days=1), revoked=True, family_id=1,
        )
        db_session.add_all([past, future])
        db_session.commit()
        assert refresh_token_crud.purge_expired(db_session) == 1
        remaining = db_session.query(RefreshToken).filter_by(user_id=u.id).all()
        assert [t.id for t in remaining] == [future.id]


class TestRunMaintenance:
    def test_runs_every_job_and_reports_counts(self, db_session):
        results = run_maintenance(db_session)
        assert set(results) == {
            "email_tokens", "oauth_codes", "refresh_tokens",
            "stale_guests", "soft_deleted_users",
        }
        # No job errored (a failure would report -1).
        assert all(v >= 0 for v in results.values())
