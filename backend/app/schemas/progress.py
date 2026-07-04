from typing import Dict, List, Optional

from pydantic import BaseModel


from pydantic import BaseModel, Field

class QuizScore(BaseModel):
    correct: int = Field(...)
    total: int = Field(...)
    updatedAt: str = Field(..., alias="updatedAt")



class LearnerProfile(BaseModel):
    goal: str = Field(..., alias="goal")
    weeklyHours: int = Field(..., alias="weeklyHours")
    level: str = Field(..., alias="level")



class UserProgressBase(BaseModel):
    profile: LearnerProfile
    completedItemIds: List[str] = Field(..., alias="completedItemIds")
    weakTopicIds: List[str] = Field(..., alias="weakTopicIds")
    notes: Dict[str, str] = Field(..., alias="notes")
    quizScores: Dict[str, QuizScore] = Field(..., alias="quizScores")
    lastSubjectId: Optional[str] = Field(None, alias="lastSubjectId")



class UserProgressCreate(UserProgressBase):
    pass


class UserProgressUpdate(UserProgressBase):
    pass


class UserProgress(UserProgressBase):
    id: int
    user_id: int

    class Config:
        from_attributes = True
        populate_by_name = True
        allow_population_by_field_name = True