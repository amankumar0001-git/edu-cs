# IITB CSE Roadmap Advanced Product Plan

## Brand & positioning (authoritative)

> **Resolves M27–M28 in [`AUDIT_FINDINGS.md`](./AUDIT_FINDINGS.md).**

**"Lattice" is the shipping product name** — it is what the README, the app UI,
and any public-facing material use. The **"IIT Bombay CSE Roadmap"** framing in
this document is *aspirational content and an early target audience*, **not the
brand**. Read every "IITB CSE" reference below as "the first, most detailed
curriculum we ship inside Lattice," not as the product's identity.

Canonical positioning statement:

> *Lattice is the prerequisite-ordered study lattice for computer science, AI,
> and robotics. It gates advanced subjects behind mastery of their foundations,
> gives you an AI tutor for every topic, and turns learning into a defensible
> credential.*

If anything in this doc conflicts with that, the statement above wins.

## Why this document exists

This app is already a strong interactive roadmap viewer, but it can become a much more complete student product:

- not only a roadmap
- not only a content browser
- but a personal academic planning and execution system

The goal is to evolve it from a static roadmap experience into a smart student companion for IIT Bombay CSE students.

## Current product strength

Right now the app already does these things well:

- semester-wise roadmap browsing
- subject-level detail view
- chapter and topic breakdown
- prerequisite, outcomes, project ideas, and pitfalls
- concept-based exploration
- searchable structured academic content

This means the foundation is already valuable. We do not need to rebuild the idea. We need to deepen it.

## Product vision

Build a platform where a student can:

- understand what to study
- know why each subject matters
- track progress topic by topic
- build projects from each course
- get AI-guided study suggestions
- prepare for internships, placements, and research
- convert the roadmap into real outcomes

## What “advanced” should mean for this app

An advanced version of this app should include five layers:

1. Content intelligence
2. Personalization
3. Execution and tracking
4. AI assistance
5. Career and outcome alignment

## Feature roadmap

## Phase 1: Turn the roadmap into a real student dashboard

These are the highest-ROI upgrades because they make the app useful every week, not just interesting once.

### 1. Student progress tracking

Add:

- completed topics
- completed subjects
- semester progress percentage
- streak or weekly study count
- personal notes per subject

Why it matters:

- users stop being passive readers
- the app becomes habit-forming

Suggested implementation:

- local storage first
- later move to user accounts + database

### 2. Personalized study planner

Add:

- weekly study goals
- subject priority selection
- available hours per week
- auto-generated study plan
- exam-mode and regular-mode planning

Why it matters:

- students usually know what is important but not what to do next
- planning is where this app can become genuinely practical

### 3. Topic-level status system

Each topic/subtopic should support statuses like:

- not started
- learning
- revised
- mastered
- weak area

Why it matters:

- this creates a real feedback loop
- revision becomes much easier later

## Phase 2: Add intelligence and better learning workflows

### 4. Smart recommendations engine

The app can recommend:

- what to study next
- which prerequisite is missing
- which project matches current skills
- which weak topics need revision
- which subjects should be taken more seriously for AI, placements, or research

Example:

"You marked recursion, pointers, and STL as weak. Before DSA gets heavy, spend 5 days strengthening CS 101 foundations."

### 5. AI study assistant inside each subject

Inside the subject drawer/page, add an AI panel that can:

- explain a concept simply
- generate practice questions
- quiz the user
- summarize a chapter
- compare two concepts
- suggest mini projects
- create a revision checklist

This is one of the most powerful upgrades because your roadmap data is already structured well enough to support it.

### 6. Adaptive revision mode

Build a revision mode where the app:

- surfaces weak topics first
- reminds students what they studied last week
- creates short revision sessions
- supports spaced repetition logic

Why it matters:

- revision is one of the biggest gaps in student workflows
- this can become a key differentiator

## Phase 3: Make it outcome-driven

### 7. Career tracks

Let users choose one or more tracks:

- software engineering
- AI/ML engineer
- research track
- systems track
- placements/interview prep
- startup/builder track

Then adapt recommendations like:

- subjects to prioritize
- projects to build
- extra skills to learn
- resources to follow

### 8. Project builder layer

For each subject, add:

- beginner project
- intermediate project
- strong portfolio project
- AI-world extension idea

Also add:

- project progress tracker
- project template links
- “skills gained” mapping

Why it matters:

- projects convert learning into visible output
- this makes the app portfolio-oriented, not only syllabus-oriented

### 9. Placement and interview mode

Special section for:

- DSA revision plans
- OS/DBMS/CN quick revision
- SQL drills
- interview question banks
- mock interview checklist
- resume project mapping

This is especially important because many students judge value by outcomes like internships and placements.

## Phase 4: Build product maturity

### 10. Authentication and cloud sync

Add:

- sign in
- save progress across devices
- cloud backup
- optional guest mode

Suggested stack:

- Firebase Auth + Firestore for fast setup

or

- Supabase Auth + Postgres for more flexibility

### 11. Analytics and behavior insights

Track:

- most studied subjects
- weak topics by user
- dropout points
- search trends
- topic completion rates

Why it matters:

- helps improve the product
- helps personalize recommendations

### 12. Better content architecture

Current roadmap data is impressive, but later it should move from one large file into:

- subject-wise JSON/TS files
- metadata schema validation
- easier admin/content editing flow

Eventually:

- build an internal content CMS

## Phase 5: Premium or standout features

### 13. Visual dependency graph

Show:

- how subjects connect
- which topics depend on others
- what unlocks AI/ML later

This could become one of the app’s signature features.

### 14. Resource quality scoring

Each resource can include:

- difficulty
- time required
- quality score
- best-for tag

Example:

- best for exam prep
- best for intuition
- best for deep mastery
- best for fast revision

### 15. Student notes and community layer

Possible future features:

- personal notes
- public notes
- peer recommendations
- senior advice
- “what I wish I knew before this course” section

This should be added carefully so quality stays high.

### 16. Mentor or faculty mode

Future mode for:

- mentors
- seniors
- clubs
- teaching assistants

They could:

- recommend study paths
- curate resources
- publish project ideas
- annotate difficult topics

## Best build order

If we want to build this smartly, the order should be:

1. Progress tracking
2. Personal study planner
3. Topic status + revision mode
4. Career tracks
5. Project builder layer
6. AI study assistant
7. Authentication + cloud sync
8. Analytics + recommendation engine

This order keeps the product useful early while still setting up bigger AI features later.

## Suggested technical architecture

## Current state

- React app
- local structured roadmap data
- strong UI and exploration flow

## Near-term architecture

- React frontend
- local storage for progress, notes, and preferences
- modularized roadmap content files
- reusable components for planner, tracker, and recommendation cards

## Mid-term architecture

- auth
- database
- API layer
- analytics
- AI assistant integration

Possible stack:

- Frontend: React + TypeScript + Vite
- Styling: existing Tailwind-based setup
- Auth/DB: Supabase or Firebase
- AI layer: Gemini or OpenAI
- Analytics: PostHog or Firebase Analytics

## Data model ideas

Examples of entities we may add:

- user
- user_preferences
- study_goal
- progress_entry
- revision_entry
- project_entry
- subject_note
- career_track
- recommended_task

## UX upgrades that would make the app feel premium

- dashboard homepage instead of landing directly into semester browsing
- “continue where you left off” card
- weekly goals widget
- progress heatmap
- revision reminders
- career-track badges
- project milestones
- clean mobile-first study mode

## Risks to avoid

- adding AI before basic tracking and planning are solid
- making the app too content-heavy without actionability
- building too many features before user progress is saved
- turning recommendations into vague motivational text
- keeping all roadmap content in one giant file for too long

## Best one-line product positioning

Possible positioning:

"An AI-powered academic roadmap and execution system for IIT Bombay CSE students."

Better, more outcome-focused version:

"A smart roadmap that helps IIT Bombay CSE students learn deeply, build projects, and prepare for placements, research, and AI-era careers."

## Immediate next steps

If we continue from here, the best next implementation tasks are:

1. Create a `docs/FEATURE_BACKLOG.md` with individual build tasks.
2. Add local progress tracking in the app.
3. Add a dashboard section with weekly goals and completion stats.
4. Refactor roadmap content into smaller files before the app grows much more.
5. Design the AI assistant experience after progress data exists.

## Final recommendation

Yes, we absolutely should create and keep a product document for this app.

Without a document, the app will grow randomly.
With a document, we can build it like a serious product:

- clear priorities
- clear phases
- clear feature order
- clear long-term vision

This file should become the base planning document for the project.
