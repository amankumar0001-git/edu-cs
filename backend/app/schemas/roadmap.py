from typing import List, Optional

from pydantic import BaseModel


class Resource(BaseModel):
    name: str
    url: str
    type: str  # 'book' | 'course' | 'practice' | 'video'


class Topic(BaseModel):
    name: str
    importance: str  # 'high' | 'medium' | 'low'
    description: Optional[str] = None
    subtopics: Optional[List[str]] = None


class Chapter(BaseModel):
    name: str
    summary: Optional[str] = None
    topics: List[Topic]


class Subject(BaseModel):
    id: str
    code: str
    name: str
    difficulty: int  # 1-5
    description: str
    chapters: List[Chapter]
    resources: List[Resource]
    priority: str  # 'core' | 'support' | 'elective'
    concepts: List[str]
    prerequisites: List[str]
    outcomes: List[str]
    practiceFocus: List[str]
    pitfalls: List[str]
    aiWorldConnection: List[str]
    projectIdeas: List[str]


class Semester(BaseModel):
    id: int
    title: str
    overview: str
    keyFocus: str
    outcomes: List[str]
    subjects: List[Subject]