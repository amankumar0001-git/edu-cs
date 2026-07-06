"""Content administration (H11 / M11 / M12).

All routes require a superuser (get_current_active_superuser), which finally puts
the previously-unenforced `is_superuser` column to work. Lets an admin edit a
subject's curriculum content live — reconciled in place, ids preserved — instead
of hand-editing content.json and redeploying.
"""
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app import crud, schemas
from app.api.deps import get_current_active_superuser
from app.db.session import get_db
from app.models.curriculum import Chapter, Subject, Topic
from app.services.content import upsert_subject_content

router = APIRouter(dependencies=[Depends(get_current_active_superuser)])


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


@router.put("/subjects/{slug}/content", response_model=schemas.SubjectDetail)
def upsert_subject_content_endpoint(
    slug: str,
    body: schemas.SubjectContentIn,
    db: Session = Depends(get_db),
):
    """Replace a subject's content, reconciling in place (topic ids preserved) and
    bumping content_version. Returns the updated subject detail."""
    subject = db.query(Subject).filter(Subject.slug == slug).first()
    if subject is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found"
        )
    upsert_subject_content(db, subject, body.model_dump())
    return crud.curriculum.get_subject_by_slug(db, slug=slug)
