from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.orm import Session

from app import crud, schemas
from app.core.config import settings
from app.db.session import get_db

router = APIRouter()

_CACHE_CONTROL = f"public, max-age={settings.CURRICULUM_CACHE_MAX_AGE}"


def _conditional(request: Request, response: Response, etag: str) -> Optional[Response]:
    """Attach ETag + Cache-Control to ``response``. If the client's If-None-Match
    already matches, return a 304 Response the caller should return instead of doing
    the expensive fetch; otherwise return None and let the caller build the body."""
    quoted = f'"{etag}"'
    inm = request.headers.get("if-none-match")
    if inm and any(t.strip() in (quoted, "*") for t in inm.split(",")):
        return Response(
            status_code=status.HTTP_304_NOT_MODIFIED,
            headers={"ETag": quoted, "Cache-Control": _CACHE_CONTROL},
        )
    response.headers["ETag"] = quoted
    response.headers["Cache-Control"] = _CACHE_CONTROL
    return None


@router.get("/tracks", response_model=List[schemas.TrackOut])
def list_tracks(request: Request, response: Response, db: Session = Depends(get_db)):
    """All tracks (Foundations, Core CS, AI/ML, Robotics) with their subjects."""
    not_modified = _conditional(request, response, crud.curriculum.collection_version(db))
    if not_modified is not None:
        return not_modified
    return crud.curriculum.get_tracks(db)


@router.get("/subjects", response_model=List[schemas.SubjectSummary])
def list_subjects(
    request: Request,
    response: Response,
    track: Optional[str] = Query(default=None, max_length=100, pattern=r"^[a-zA-Z0-9_-]+$", description="Filter by track slug"),
    db: Session = Depends(get_db),
):
    # Fold the track filter into the ETag so a 304 can't cross responses that differ
    # only by query param.
    etag = f"{crud.curriculum.collection_version(db)}-{track or 'all'}"
    not_modified = _conditional(request, response, etag)
    if not_modified is not None:
        return not_modified
    return crud.curriculum.get_subjects(db, track_slug=track)


@router.get("/graph", response_model=schemas.GraphOut)
def prerequisite_graph(request: Request, response: Response, db: Session = Depends(get_db)):
    """Prerequisite dependency graph (nodes + directed edges) for gating/visuals."""
    not_modified = _conditional(request, response, crud.curriculum.collection_version(db))
    if not_modified is not None:
        return not_modified
    return crud.curriculum.get_graph(db)


@router.get("/subjects/{slug}", response_model=schemas.SubjectDetail)
def get_subject(
    slug: str, request: Request, response: Response, db: Session = Depends(get_db)
):
    version = crud.curriculum.subject_version(db, slug=slug)
    if version is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found"
        )
    not_modified = _conditional(request, response, f"{slug}-{version}")
    if not_modified is not None:
        return not_modified
    subject = crud.curriculum.get_subject_by_slug(db, slug=slug)
    if subject is None:  # pragma: no cover - raced delete between version + fetch
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found"
        )
    return subject
