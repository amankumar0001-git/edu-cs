# Lattice — Feature Backlog

A prioritized, ROI-ranked backlog of what's missing, distilled from a full codebase audit and
[`ADVANCED_APP_ROADMAP.md`](./ADVANCED_APP_ROADMAP.md). Ranked so the product stays useful at every step.

## Guiding insight: the data model is richer than the product

Several fields are **already stored** by the backend but have **no UI or endpoint** yet. These are the
highest-ROI features because the hard part (schema + persistence) is done.

| Stored today (unused) | Where | Unlocks feature |
| --- | --- | --- |
| `quiz_scores` | `UserProgress` / `src/api.ts` | **Quiz mode** |
| `weak_topic_ids` | `UserProgress` | **Weak-area revision / spaced repetition** |
| `project_ideas`, `practice_focus` | `Subject` (JSON) | **Project builder / tracker** |
| `/curriculum/graph` (served, not visualized) | `curriculum.py` | **Visual dependency graph** |
| `is_superuser` + `get_current_active_superuser` (defined, unused) | `deps.py` | **Admin content CMS** |
| `profile` (goal, weeklyHours, level) | `UserProgress` | **Study planner** |

---

## Effort / value key
Effort: **S** ≈ 1–2 days · **M** ≈ 3–5 days · **L** ≈ 1–2 weeks · **XL** ≈ multi-week.

---

## P0 — Highest ROI (build next)

### 1. Study planner  ·  value: ★★★★★  ·  effort: M
Turn `profile` (goal, weekly hours, level) into an auto-generated weekly plan: which subjects/topics to do this
week, given available hours and priorities. Add exam-mode vs steady-mode. **Why:** users know *what* matters
but not *what to do next week* — this is where Lattice becomes a weekly habit, not a one-time browse.

### 2. Topic-level status system  ·  value: ★★★★★  ·  effort: M
Replace the binary complete/incomplete with: `not-started → learning → revised → mastered`, plus a `weak-area`
flag (persist to the existing `weak_topic_ids`). **Why:** creates the feedback loop that revision and
recommendations depend on. Prerequisite for #3 and #6.

### 3. Adaptive revision mode  ·  value: ★★★★☆  ·  effort: M
Surface weak topics first, remind users of what they studied recently, and schedule short spaced-repetition
sessions. Reads `weak_topic_ids` + status from #2. **Why:** revision is the biggest gap in self-study
workflows and a genuine differentiator.

### 4. Visual dependency graph  ·  value: ★★★★☆  ·  effort: M
Render `/curriculum/graph` (already served) as an interactive Hasse/DAG view: what unlocks what, what's
locked, the path to a target subject. **Why:** the roadmap doc calls this a "signature feature"; it makes the
prerequisite mechanic tangible and is strongly on-brand for "Lattice."

---

## P1 — High value (soon after)

### 5. Quiz mode  ·  value: ★★★★☆  ·  effort: M
A real quiz UI per subject/topic (the AI tutor can generate questions), persisting to `quiz_scores`. Feed wrong
answers into `weak_topic_ids` → #3. **Why:** turns passive reading into active recall; closes the loop with
revision.

### 6. Project builder / tracker  ·  value: ★★★★☆  ·  effort: M
Surface each subject's `project_ideas`/`practice_focus` as beginner → intermediate → portfolio projects, with a
progress tracker and a "skills gained" mapping. **Why:** converts learning into visible output; makes the app
portfolio-oriented, not just syllabus-oriented.

### 7. Smart recommendations  ·  value: ★★★★☆  ·  effort: M
"What to study next," "which prerequisite is missing," "which weak topics to revise," "which project fits your
level." Built on #2/#3 data. **Why:** ties the pieces together into guidance. **Risk:** keep it concrete and
data-driven, never vague motivational text.

---

## P2 — Outcome-driven

### 8. Career tracks  ·  value: ★★★☆☆  ·  effort: L
Let users pick SWE / AI-ML / research / systems / placements / startup, and re-weight subject priority,
projects, and resources accordingly.

### 9. Placement & interview mode  ·  value: ★★★☆☆  ·  effort: L
DSA revision plans, OS/DBMS/CN quick revision, SQL drills, an interview question bank, and resume→project
mapping. **Why:** many learners judge value by placement outcomes.

---

## P3 — Product maturity & platform

### 10. Admin content CMS  ·  value: ★★★☆☆  ·  effort: L
Use the existing `is_superuser` / `get_current_active_superuser` to build authenticated admin endpoints + UI for
editing tracks/subjects/topics/resources — replacing hand-editing `content.json`. **Why:** the auth scaffolding
already exists; content editing is currently a manual JSON + reseed loop.

### 11. Content architecture refactor  ·  value: ★★☆☆☆  ·  effort: M
Split the ~3MB `backend/curriculum/content.json` into per-subject files with schema validation. Pairs with #10.

### 12. Analytics & behavior insights  ·  value: ★★★☆☆  ·  effort: M
Track most-studied subjects, weak topics, drop-off points, and completion rates (self-hosted / privacy-first).
Feeds #7 and product decisions. Ensure it's covered by the new Privacy Policy + cookie consent.

### 13. Resource quality scoring  ·  value: ★★☆☆☆  ·  effort: M
Add difficulty / time / quality / "best-for" tags to resources (best for exam prep, intuition, deep mastery,
fast revision).

### 14. Community & mentor layer  ·  value: ★★☆☆☆  ·  effort: XL
Public notes, peer/senior recommendations, "what I wish I knew before this course," and a mentor/TA mode.
**Risk:** add carefully so content quality stays high; likely last.

---

## Recently shipped (this iteration)
Rebrand to **Lattice** (name, unified logo, favicon/PWA icons, OG image); dedicated Header + Footer with
navigation; public **landing page**; **About / Privacy / Terms / Contact / Help / 404** pages; **real-URL
routing** (shareable Dashboard, Curriculum, and subject deep-links); **light/dark theme** with a semantic token
system; **SEO** (OG/Twitter meta, `robots.txt`, `sitemap.xml`) and a **cookie-consent** notice.
