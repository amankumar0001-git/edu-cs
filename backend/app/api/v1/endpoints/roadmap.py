from typing import List

from fastapi import APIRouter, HTTPException

from app.schemas.roadmap import Semester, Subject

router = APIRouter()

# Sample data - TODO: Load from database or file
sample_subjects: List[Subject] = [
    {
        "id": "cs101",
        "code": "CS 101",
        "name": "Computer Programming & Utilization",
        "difficulty": 3,
        "priority": "core",
        "description": "Your first programming course should teach thinking, not just syntax.",
        "concepts": ["Control Flow", "Functions", "Recursion", "Arrays", "Pointers", "STL Basics"],
        "prerequisites": ["School-level algebra", "Willingness to practice daily"],
        "outcomes": ["Implement well-structured programs using functions and modular design"],
        "practiceFocus": ["Solve 25-40 beginner programming problems"],
        "pitfalls": ["Memorizing syntax without understanding state changes"],
        "aiWorldConnection": ["Programming fluency is the minimum entry point for ML experimentation"],
        "projectIdeas": ["CLI-based student planner in C++"],
        "chapters": [
            {
                "name": "Programming Basics",
                "summary": "Learn the grammar of programming",
                "topics": [
                    {
                        "name": "Variables and Types",
                        "importance": "high",
                        "subtopics": ["Primitive types", "Type casting", "Overflow awareness"]
                    }
                ]
            }
        ],
        "resources": [
            {
                "name": "CS101 IIT Bombay",
                "url": "https://www.cse.iitb.ac.in/~cs101/",
                "type": "course"
            }
        ]
    }
]

sample_semesters: List[Semester] = [
    {
        "id": 1,
        "title": "Semester 1: Foundations and Academic Habits",
        "overview": "Build durable problem-solving habits, mathematical maturity, and basic software fluency",
        "keyFocus": "Build durable problem-solving habits",
        "outcomes": ["Code simple programs confidently"],
        "subjects": sample_subjects
    }
]

@router.get("/", response_model=List[Semester])
async def get_roadmap():
    return sample_semesters

@router.get("/{subject_id}", response_model=Subject)
async def get_subject(subject_id: str):
    subject = next((s for s in sample_subjects if s["id"] == subject_id), None)
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")
    return subject