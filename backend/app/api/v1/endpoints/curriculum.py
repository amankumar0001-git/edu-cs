from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app import crud, schemas
from app.db.session import get_db

router = APIRouter()


@router.get("/tracks", response_model=List[schemas.TrackOut])
def list_tracks(db: Session = Depends(get_db)):
    """All tracks (Foundations, Core CS, AI/ML, Robotics) with their subjects."""
    return crud.curriculum.get_tracks(db)


@router.get("/subjects", response_model=List[schemas.SubjectSummary])
def list_subjects(
    track: Optional[str] = Query(default=None, description="Filter by track slug"),
    db: Session = Depends(get_db),
):
    return crud.curriculum.get_subjects(db, track_slug=track)


@router.get("/graph", response_model=schemas.GraphOut)
def prerequisite_graph(db: Session = Depends(get_db)):
    """Prerequisite dependency graph (nodes + directed edges) for gating/visuals."""
    return crud.curriculum.get_graph(db)


@router.get("/subjects/{slug}", response_model=schemas.SubjectDetail)
def get_subject(slug: str, db: Session = Depends(get_db)):
    subject = crud.curriculum.get_subject_by_slug(db, slug=slug)
    if subject is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found"
        )
    return subject
