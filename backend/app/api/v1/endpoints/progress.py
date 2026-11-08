from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app import crud, schemas
from app.api.deps import get_current_user
from app.crud.progress import StaleWriteError
from app.db.session import get_db

router = APIRouter()


def _conflict(exc: StaleWriteError) -> HTTPException:
    """Turn an optimistic-concurrency conflict (H9) into a 409 that tells the
    client the authoritative version to re-hydrate to."""
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={
            "message": "Progress was updated on another device. Re-sync and retry.",
            "current_version": exc.current_version,
        },
    )

DEFAULT_PROGRESS = {
    "profile": {
        "goal": "placements",
        "weeklyHours": 12,
        "level": "steady",
        "mode": "steady",
        "examDate": None,
    },
    "completedItemIds": [],
    "weakTopicIds": [],
    "notes": {},
    "quizScores": {},
    "topicStatus": {},
    "srMeta": {},
    "projects": {},
    "activityLog": {},
    "lastSubjectId": None,
    "version": 0,
}


def _default_create() -> schemas.UserProgressCreate:
    return schemas.UserProgressCreate(**DEFAULT_PROGRESS)


@router.get("/me", response_model=schemas.UserProgress)
async def get_progress(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    progress = crud.progress.get_by_user(db, user_id=current_user.id)
    if not progress:
        # Atomic create-if-absent (no check-then-insert race).
        progress = crud.progress.ensure_row(
            db, user_id=current_user.id, default_obj_in=_default_create()
        )
    return progress


@router.post("/me", response_model=schemas.UserProgress)
async def save_progress(
    progress_in: schemas.UserProgressCreate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
    expected_version: Optional[int] = Query(
        default=None,
        ge=0,
        description="Optimistic-concurrency guard (H9): the version the client "
        "last saw. If it no longer matches, the write is rejected with 409.",
    ),
):
    """Full replace of the user's progress (atomic, bumps version). Pass
    expected_version to reject a stale overwrite with 409 instead of clobbering a
    newer save from another device."""
    try:
        return crud.progress.save_full(
            db,
            user_id=current_user.id,
            obj_in=progress_in,
            expected_version=expected_version,
        )
    except StaleWriteError as exc:
        raise _conflict(exc)


@router.patch("/me", response_model=schemas.UserProgress)
async def patch_progress(
    patch_in: schemas.UserProgressPatch,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
    expected_version: Optional[int] = Query(
        default=None,
        ge=0,
        description="Optimistic-concurrency guard (H9): the version the client "
        "last saw. If it no longer matches, the write is rejected with 409.",
    ),
):
    """Field-level merge: maps merge by key, id-lists set-union, whole-object
    fields replace. Safe for concurrent granular updates from multiple tabs. Pass
    expected_version for optimistic-concurrency rejection (409) on a stale base."""
    try:
        return crud.progress.merge_by_user(
            db,
            user_id=current_user.id,
            patch=patch_in,
            default_obj_in=_default_create(),
            expected_version=expected_version,
        )
    except StaleWriteError as exc:
        raise _conflict(exc)


@router.post("/reset", response_model=schemas.UserProgress)
async def reset_progress(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    crud.progress.remove_by_user(db, user_id=current_user.id)
    return crud.progress.create_with_user(
        db, obj_in=_default_create(), user_id=current_user.id
    )
