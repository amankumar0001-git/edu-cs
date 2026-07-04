from typing import Dict, List, Optional

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    """Base for schemas that speak camelCase to the frontend but map to
    snake_case ORM columns. Accepts either casing on input; serializes camelCase."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


from pydantic import BaseModel, Field

class QuizScore(CamelModel):
    correct: int
    total: int
    updated_at: str


class LearnerProfile(CamelModel):
    goal: str  # 'placements' | 'ai-ml' | 'systems' | 'research' | 'startup'
    weekly_hours: int
    level: str  # 'beginner' | 'steady' | 'advanced'


class UserProgressBase(CamelModel):
    profile: LearnerProfile
    completed_item_ids: List[str]
    weak_topic_ids: List[str]
    notes: Dict[str, str]
    quiz_scores: Dict[str, QuizScore]
    last_subject_id: Optional[str] = None


class UserProgressCreate(UserProgressBase):
    pass


class UserProgressUpdate(UserProgressBase):
    pass


class UserProgress(UserProgressBase):
    id: int
    user_id: int
