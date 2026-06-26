from typing import Any, Dict, Optional, Union

from sqlalchemy.orm import Session

from app.crud.base import CRUDBase
from app.models.progress import UserProgress
from app.schemas.progress import UserProgressCreate, UserProgressUpdate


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

    def remove_by_user(self, db: Session, *, user_id: int) -> UserProgress:
        obj = db.query(UserProgress).filter(UserProgress.user_id == user_id).first()
        if obj:
            db.delete(obj)
            db.commit()
        return obj


progress = CRUDProgress(UserProgress)