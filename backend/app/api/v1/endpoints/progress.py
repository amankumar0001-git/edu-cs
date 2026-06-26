from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app import crud, schemas
from app.api.v1.endpoints.auth import get_current_user
from app.db.session import get_db

router = APIRouter()

DEFAULT_PROGRESS = {
    "profile": {
        "goal": "placements",
        "weeklyHours": 12,
        "level": "steady"
    },
    "completedItemIds": [],
    "weakTopicIds": [],
    "notes": {},
    "quizScores": {},
    "lastSubjectId": None,
}


@router.get("/me", response_model=schemas.UserProgress)
async def get_progress(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    progress = crud.progress.get_by_user(db, user_id=current_user.id)
    if not progress:
        progress = crud.progress.create_with_user(
            db, obj_in=schemas.UserProgressCreate(**DEFAULT_PROGRESS), user_id=current_user.id
        )
    return progress

@router.post("/me", response_model=schemas.UserProgress)
async def save_progress(
    progress_in: schemas.UserProgressCreate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    progress = crud.progress.get_by_user(db, user_id=current_user.id)
    if progress:
        return crud.progress.update(db, db_obj=progress, obj_in=progress_in)
    return crud.progress.create_with_user(db, obj_in=progress_in, user_id=current_user.id)

@router.post("/reset", response_model=schemas.UserProgress)
async def reset_progress(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    crud.progress.remove_by_user(db, user_id=current_user.id)
    return crud.progress.create_with_user(db, obj_in=schemas.UserProgressCreate(**DEFAULT_PROGRESS), user_id=current_user.id)
