import json
from typing import Optional

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.crud.base import CRUDBase
from app.middleware.body_size import DEFAULT_MAX_BODY_BYTES
from app.models.progress import UserProgress
from app.schemas.progress import (
    UserProgressCreate,
    UserProgressPatch,
    UserProgressUpdate,
)

# How each field is reconciled by the PATCH merge / full save.
_MAP_FIELDS = ("topic_status", "sr_meta", "projects", "notes", "quiz_scores")
# Merged by MAX per key (day-count tallies must never lose a day across devices).
_MAX_MERGE_FIELDS = ("activity_log",)
_LIST_FIELDS = ("completed_item_ids", "weak_topic_ids")
_REPLACE_FIELDS = ("profile", "last_subject_id")
_ALL_WRITE_FIELDS = _MAP_FIELDS + _MAX_MERGE_FIELDS + _LIST_FIELDS + _REPLACE_FIELDS
# Replace-fields that may legitimately be cleared to null via PATCH.
_NULLABLE_REPLACE = frozenset({"last_subject_id"})


class ProgressLimitError(Exception):
    """The merged document would exceed the limits on a full save."""


def _check_merged_size(obj: UserProgress) -> None:
    data = {field: getattr(obj, field) for field in _ALL_WRITE_FIELDS}
    for field, value in data.items():
        limit = {"activity_log": 1200, "notes": 1000}.get(field, 5000)
        if isinstance(value, (list, dict)) and len(value) > limit:
            raise ProgressLimitError
    if len(json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()) > DEFAULT_MAX_BODY_BYTES:
        raise ProgressLimitError


class StaleWriteError(Exception):
    """Optimistic-concurrency conflict (H9): a write's expected_version no longer
    matches the row's current version (another device wrote in between). Carries
    the current version so the endpoint can tell the client what to re-hydrate to."""

    def __init__(self, current_version: int) -> None:
        self.current_version = current_version
        super().__init__(f"stale write: current version is {current_version}")


class CRUDProgress(CRUDBase[UserProgress, UserProgressCreate, UserProgressUpdate]):
    def get_by_user(self, db: Session, *, user_id: int) -> Optional[UserProgress]:
        return db.query(UserProgress).filter(UserProgress.user_id == user_id).first()

    def create_with_user(
        self, db: Session, *, obj_in: UserProgressCreate, user_id: int
    ) -> UserProgress:
        obj_in_data = obj_in.model_dump()
        db_obj = UserProgress(**obj_in_data, user_id=user_id)
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

    def _insert_if_missing(
        self, db: Session, *, user_id: int, default_obj_in: UserProgressCreate
    ) -> None:
        """Guarantee a progress row exists for the user without racing (two
        concurrent first-writes used to both INSERT → unique violation / 500)."""
        stmt = (
            pg_insert(UserProgress)
            .values(user_id=user_id, **default_obj_in.model_dump(exclude={"version"}), version=0)
            .on_conflict_do_nothing(constraint="uq_user_progress_user_id")
        )
        db.execute(stmt)

    def ensure_row(
        self, db: Session, *, user_id: int, default_obj_in: UserProgressCreate
    ) -> UserProgress:
        self._insert_if_missing(db, user_id=user_id, default_obj_in=default_obj_in)
        db.commit()
        return db.execute(
            select(UserProgress).where(UserProgress.user_id == user_id)
        ).scalar_one()

    def _lock(self, db: Session, *, user_id: int) -> UserProgress:
        return db.execute(
            select(UserProgress)
            .where(UserProgress.user_id == user_id)
            .execution_options(populate_existing=True)
            .with_for_update()
        ).scalar_one()

    def save_full(
        self,
        db: Session,
        *,
        user_id: int,
        obj_in: UserProgressCreate,
        expected_version: Optional[int] = None,
    ) -> UserProgress:
        """Full replace (POST /me). Atomic (ensure + row lock) and bumps a change
        counter. Uses exclude_unset so a client that OMITS a newer optional field
        (topic_status, sr_meta, projects) preserves it rather than wiping it — the
        classic full-replace + new-optional-field data-loss trap. The current
        client always sends every field, so this is a normal full replace for it.

        When expected_version is supplied (H9), a mismatch against the locked row's
        version raises StaleWriteError instead of clobbering a newer write."""
        self._insert_if_missing(db, user_id=user_id, default_obj_in=obj_in)
        obj = self._lock(db, user_id=user_id)
        if expected_version is not None and (obj.version or 0) != expected_version:
            raise StaleWriteError(obj.version or 0)
        data = obj_in.model_dump(exclude_unset=True)
        for field in _ALL_WRITE_FIELDS:
            if field in data:
                setattr(obj, field, data[field])
        obj.version = (obj.version or 0) + 1
        db.add(obj)
        db.commit()
        db.refresh(obj)
        return obj

    def merge_by_user(
        self,
        db: Session,
        *,
        user_id: int,
        patch: UserProgressPatch,
        default_obj_in: UserProgressCreate,
        expected_version: Optional[int] = None,
    ) -> UserProgress:
        """Field-level merge (PATCH /me): maps merge by key, id-lists set-union,
        whole-object fields replace. The per-user SELECT ... FOR UPDATE serializes
        writes so a concurrent merge can't lose the other's keys.

        When expected_version is supplied (H9), a mismatch against the locked row's
        version raises StaleWriteError so the client can re-hydrate and retry."""
        self._insert_if_missing(db, user_id=user_id, default_obj_in=default_obj_in)
        obj = self._lock(db, user_id=user_id)
        if expected_version is not None and (obj.version or 0) != expected_version:
            raise StaleWriteError(obj.version or 0)
        data = patch.model_dump(exclude_unset=True)
        for field in _MAP_FIELDS:
            if data.get(field) is not None:
                setattr(obj, field, {**(getattr(obj, field) or {}), **data[field]})
        for field in _MAX_MERGE_FIELDS:
            if data.get(field) is not None:
                merged = dict(getattr(obj, field) or {})
                for k, v in data[field].items():
                    merged[k] = max(int(merged.get(k) or 0), int(v or 0))
                setattr(obj, field, merged)
        for field in _LIST_FIELDS:
            if data.get(field) is not None:
                setattr(
                    obj, field, sorted({*(getattr(obj, field) or []), *data[field]})
                )
        for field in _REPLACE_FIELDS:
            # Nullable replace-fields (last_subject_id) may be explicitly cleared.
            if field in data and (data[field] is not None or field in _NULLABLE_REPLACE):
                setattr(obj, field, data[field])
        _check_merged_size(obj)
        obj.version = (obj.version or 0) + 1
        db.add(obj)
        db.commit()
        db.refresh(obj)
        return obj

    def remove_by_user(self, db: Session, *, user_id: int) -> Optional[UserProgress]:
        obj = self.get_by_user(db, user_id=user_id)
        if obj:
            db.delete(obj)
            db.commit()
        return obj


progress = CRUDProgress(UserProgress)
