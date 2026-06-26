from typing import Dict, List, Optional

from pydantic import BaseModel


class QuizScore(BaseModel):
    correct: int
    total: int
    updatedAt: str


class LearnerProfile(BaseModel):
    goal: str  # 'placements' | 'ai-ml' | 'systems' | 'research' | 'startup'
    weeklyHours: int
    level: str  # 'beginner' | 'steady' | 'advanced'


class UserProgressBase(BaseModel):
    profile: LearnerProfile
    completedItemIds: List[str]
    weakTopicIds: List[str]
    notes: Dict[str, str]
    quizScores: Dict[str, QuizScore]
    lastSubjectId: Optional[str] = None


class UserProgressCreate(UserProgressBase):
    pass


class UserProgressUpdate(UserProgressBase):
    pass


class UserProgress(UserProgressBase):
    id: int
    user_id: int

    class Config:
        from_attributes = True