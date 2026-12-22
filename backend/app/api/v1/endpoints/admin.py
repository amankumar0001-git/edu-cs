"""Content administration (H11 / M11 / M12).

All routes require a superuser (get_current_active_superuser), which finally puts
the previously-unenforced `is_superuser` column to work. Lets an admin edit a
subject's curriculum content live — reconciled in place, ids preserved — instead
of hand-editing content.json and redeploying.
"""
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, selectinload

from app import crud, schemas
from app.api.deps import get_current_active_superuser
from app.db.session import get_db
from app.models.curriculum import Chapter, Subject, Topic
from app.services.content import (
    subject_content_out,
    upsert_subject_content,
    validate_content_titles,
)

router = APIRouter(dependencies=[Depends(get_current_active_superuser)])


def _load_subject_for_content(db: Session, slug: str) -> Optional[Subject]:
    return (
        db.query(Subject)
        .options(
            selectinload(Subject.resources),
            selectinload(Subject.chapters)
            .selectinload(Chapter.topics)
            .selectinload(Topic.subtopics),
            selectinload(Subject.chapters)
            .selectinload(Chapter.topics)
            .selectinload(Topic.resources),
        )
        .filter(Subject.slug == slug)
        .first()
    )


@router.get("/subjects", response_model=List[schemas.AdminSubjectRow])
def list_admin_subjects(db: Session = Depends(get_db)):
    """Every subject with its current content_version and chapter/topic counts."""
    subjects = db.query(Subject).order_by(Subject.position).all()
    rows = []
    for s in subjects:
        n_chapters = db.query(Chapter).filter(Chapter.subject_id == s.id).count()
        n_topics = (
            db.query(Topic).join(Chapter).filter(Chapter.subject_id == s.id).count()
        )
        rows.append(
            schemas.AdminSubjectRow(
                id=s.id,
                slug=s.slug,
                title=s.title,
                content_version=s.content_version,
                chapters=n_chapters,
                topics=n_topics,
            )
        )
    return rows


@router.get("/subjects/{slug}/content", response_model=schemas.SubjectContentOut)
def get_admin_subject_content(slug: str, db: Session = Depends(get_db)):
    """A subject's current content in the exact shape the PUT below accepts, so
    the editor can GET, edit, and PUT back without any field remapping."""
    subject = _load_subject_for_content(db, slug)
    if subject is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found"
        )
    return subject_content_out(subject)


@router.put("/subjects/{slug}/content", response_model=schemas.SubjectDetail)
def upsert_subject_content_endpoint(
    slug: str,
    body: schemas.SubjectContentIn,
    db: Session = Depends(get_db),
    expected_version: Optional[int] = Query(
        default=None,
        ge=1,
        description="Optimistic-concurrency guard: the content_version the editor "
        "loaded. If it no longer matches, the write is rejected with 409 so a "
        "second admin's edit isn't silently clobbered.",
    ),
):
    """Reconcile a subject's content in place (topic ids preserved by natural-key
    matching) and bump content_version. PARTIAL by key: absent top-level keys are
    left untouched (model_dump(exclude_unset=True)); present keys fully replace
    their level. Rejects blank/duplicate sibling titles (422) and stale writes (409)."""
    subject = db.query(Subject).filter(Subject.slug == slug).with_for_update().first()
    if subject is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found"
        )
    if expected_version is not None and subject.content_version != expected_version:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "message": "This subject was edited elsewhere. Reload and reapply your changes.",
                "current_version": subject.content_version,
            },
        )
    # exclude_unset so omitted keys are left untouched instead of resetting to
    # their Pydantic defaults (which would delete the whole chapter/topic tree).
    data = body.model_dump(exclude_unset=True)
    try:
        validate_content_titles(data)
    except ValueError:
        raise HTTPException(status_code=422, detail="Use unique, non-empty titles within each section.")
    upsert_subject_content(db, subject, data)
    return crud.curriculum.get_subject_by_slug(db, slug=slug)
