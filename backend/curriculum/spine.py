"""The deterministic curriculum spine: tracks, the ordered subjects in each,
and the directed prerequisite edges between subjects (by slug).

Grounded in the topological sequence from MIT/Stanford/CMU/Berkeley + OSSU:
  Foundations (math + programming) -> Core CS -> AI/ML and Robotics tracks.

Per-subject *content* (chapters -> topics -> subtopics, notes, resources) lives
in curriculum/content.json and is merged in by seed_curriculum.py.
"""

TRACKS = [
    {
        "slug": "foundations",
        "title": "Foundations",
        "kind": "foundation",
        "description": "The mathematics and programming bedrock. Study these first — everything else depends on them.",
    },
    {
        "slug": "core-cs",
        "title": "Core Computer Science",
        "kind": "core",
        "description": "The canonical CS spine: data structures, systems, operating systems, networks, databases, and theory.",
    },
    {
        "slug": "ai-ml",
        "title": "AI & Machine Learning",
        "kind": "ai_ml",
        "description": "From classical AI and machine learning through deep learning into NLP, vision, and reinforcement learning.",
    },
    {
        "slug": "robotics",
        "title": "Robotics",
        "kind": "robotics",
        "description": "Kinematics, dynamics, control, perception, SLAM, and integration — the science of embodied intelligence.",
    },
]

# Each subject: slug, title, track slug, code label, difficulty (1-5),
# est_hours, and prereqs (list of subject slugs that must come first).
SUBJECTS = [
    # ---- Foundations ----
    {"slug": "intro-programming", "title": "Introduction to Programming", "track": "foundations", "code": "F1", "difficulty": 2, "est_hours": 90, "prereqs": []},
    {"slug": "single-var-calculus", "title": "Single-Variable Calculus", "track": "foundations", "code": "F2", "difficulty": 2, "est_hours": 80, "prereqs": []},
    {"slug": "discrete-math", "title": "Discrete Mathematics", "track": "foundations", "code": "F3", "difficulty": 3, "est_hours": 90, "prereqs": []},
    {"slug": "multivar-calculus", "title": "Multivariable Calculus", "track": "foundations", "code": "F4", "difficulty": 3, "est_hours": 70, "prereqs": ["single-var-calculus"]},
    {"slug": "linear-algebra", "title": "Linear Algebra", "track": "foundations", "code": "F5", "difficulty": 3, "est_hours": 80, "prereqs": ["single-var-calculus"]},
    {"slug": "probability-statistics", "title": "Probability & Statistics", "track": "foundations", "code": "F6", "difficulty": 3, "est_hours": 80, "prereqs": ["discrete-math"]},

    # ---- Core CS ----
    {"slug": "dsa", "title": "Data Structures & Algorithms", "track": "core-cs", "code": "C1", "difficulty": 4, "est_hours": 140, "prereqs": ["intro-programming", "discrete-math"]},
    {"slug": "computer-systems", "title": "Computer Systems & Architecture", "track": "core-cs", "code": "C2", "difficulty": 4, "est_hours": 130, "prereqs": ["intro-programming"]},
    {"slug": "operating-systems", "title": "Operating Systems", "track": "core-cs", "code": "C3", "difficulty": 4, "est_hours": 120, "prereqs": ["computer-systems"]},
    {"slug": "computer-networking", "title": "Computer Networking", "track": "core-cs", "code": "C4", "difficulty": 3, "est_hours": 90, "prereqs": ["operating-systems"]},
    {"slug": "databases", "title": "Databases", "track": "core-cs", "code": "C5", "difficulty": 3, "est_hours": 100, "prereqs": ["dsa", "computer-systems"]},
    {"slug": "theory-of-computation", "title": "Theory of Computation", "track": "core-cs", "code": "C6", "difficulty": 4, "est_hours": 90, "prereqs": ["discrete-math"]},
    {"slug": "software-engineering", "title": "Software Engineering", "track": "core-cs", "code": "C7", "difficulty": 2, "est_hours": 70, "prereqs": ["intro-programming"]},
    {"slug": "compilers", "title": "Compilers", "track": "core-cs", "code": "C8", "difficulty": 5, "est_hours": 110, "prereqs": ["dsa", "computer-systems", "theory-of-computation"]},
    {"slug": "distributed-systems", "title": "Distributed Systems", "track": "core-cs", "code": "C9", "difficulty": 5, "est_hours": 110, "prereqs": ["operating-systems", "computer-networking"]},

    # ---- AI / ML ----
    {"slug": "classical-ai", "title": "Classical Artificial Intelligence", "track": "ai-ml", "code": "A1", "difficulty": 3, "est_hours": 90, "prereqs": ["dsa", "probability-statistics"]},
    {"slug": "machine-learning", "title": "Machine Learning", "track": "ai-ml", "code": "A2", "difficulty": 4, "est_hours": 130, "prereqs": ["linear-algebra", "probability-statistics", "multivar-calculus", "dsa"]},
    {"slug": "deep-learning", "title": "Deep Learning", "track": "ai-ml", "code": "A3", "difficulty": 4, "est_hours": 130, "prereqs": ["machine-learning"]},
    {"slug": "nlp", "title": "Natural Language Processing", "track": "ai-ml", "code": "A4", "difficulty": 4, "est_hours": 110, "prereqs": ["deep-learning"]},
    {"slug": "computer-vision", "title": "Computer Vision", "track": "ai-ml", "code": "A5", "difficulty": 4, "est_hours": 110, "prereqs": ["deep-learning"]},
    {"slug": "reinforcement-learning", "title": "Reinforcement Learning", "track": "ai-ml", "code": "A6", "difficulty": 5, "est_hours": 120, "prereqs": ["machine-learning", "probability-statistics"]},

    # ---- Robotics ----
    {"slug": "robot-kinematics", "title": "Robot Kinematics", "track": "robotics", "code": "R1", "difficulty": 4, "est_hours": 90, "prereqs": ["linear-algebra"]},
    {"slug": "robot-dynamics", "title": "Robot Dynamics", "track": "robotics", "code": "R2", "difficulty": 4, "est_hours": 90, "prereqs": ["robot-kinematics", "multivar-calculus"]},
    {"slug": "control-theory", "title": "Control Theory", "track": "robotics", "code": "R3", "difficulty": 4, "est_hours": 100, "prereqs": ["robot-dynamics"]},
    {"slug": "motion-planning", "title": "Motion Planning & Navigation", "track": "robotics", "code": "R4", "difficulty": 4, "est_hours": 90, "prereqs": ["dsa", "robot-kinematics"]},
    {"slug": "robot-perception", "title": "Perception for Robotics", "track": "robotics", "code": "R5", "difficulty": 4, "est_hours": 100, "prereqs": ["linear-algebra", "probability-statistics", "computer-vision"]},
    {"slug": "slam", "title": "State Estimation & SLAM", "track": "robotics", "code": "R6", "difficulty": 5, "est_hours": 110, "prereqs": ["probability-statistics", "robot-perception"]},
    {"slug": "ros", "title": "ROS & Systems Integration", "track": "robotics", "code": "R7", "difficulty": 3, "est_hours": 70, "prereqs": ["intro-programming", "robot-kinematics"]},
    {"slug": "learning-robotics", "title": "Learning-based Robotics", "track": "robotics", "code": "R8", "difficulty": 5, "est_hours": 100, "prereqs": ["reinforcement-learning", "deep-learning", "control-theory"]},
]


def subject_slugs():
    return [s["slug"] for s in SUBJECTS]


def validate_spine():
    """Sanity check: every prereq references a real subject and precedes its dependent."""
    slugs = set(subject_slugs())
    order = {s["slug"]: i for i, s in enumerate(SUBJECTS)}
    errors = []
    for s in SUBJECTS:
        for p in s["prereqs"]:
            if p not in slugs:
                errors.append(f"{s['slug']}: unknown prereq '{p}'")
            elif order[p] >= order[s["slug"]]:
                errors.append(f"{s['slug']}: prereq '{p}' does not come before it (topological order)")
    track_slugs = {t["slug"] for t in TRACKS}
    for s in SUBJECTS:
        if s["track"] not in track_slugs:
            errors.append(f"{s['slug']}: unknown track '{s['track']}'")
    return errors


if __name__ == "__main__":
    errs = validate_spine()
    if errs:
        print("SPINE INVALID:")
        for e in errs:
            print("  -", e)
        raise SystemExit(1)
    print(f"Spine OK: {len(TRACKS)} tracks, {len(SUBJECTS)} subjects, "
          f"{sum(len(s['prereqs']) for s in SUBJECTS)} prerequisite edges.")
