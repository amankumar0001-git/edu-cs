# Lattice — Product-State Report

*Prepared 2026-07-18 from the repo at `c:/Users/Itgeeks/Desktop/Aman Kumar/edu-cs` (branch `audit-remediation`). Every claim cites the doc or file it comes from. Purpose: give a new master plan a truthful baseline so it builds on — rather than duplicates — the seven existing planning docs.*

---

## 1. Current product vision per the existing docs

### 1.1 The canonical positioning (authoritative)

Two docs converge on one positioning statement, and both declare it authoritative:

> *"Lattice is the prerequisite-ordered study lattice for computer science, AI, and robotics. It gates advanced subjects behind mastery of their foundations, gives you an AI tutor for every topic, and turns learning into a defensible credential."*
> — `docs/ADVANCED_APP_ROADMAP.md` (Brand & positioning section, marked "authoritative") and `docs/IMPROVEMENT_PLAN.md` (Positioning to converge on; adds "…you can put on your résumé").

The brand question is settled: **"Lattice" is the shipping product name**; the "IIT Bombay CSE Roadmap" framing that pervades `ADVANCED_APP_ROADMAP.md` is explicitly demoted to "aspirational content and an early target audience, not the brand" (`ADVANCED_APP_ROADMAP.md`, resolving M27–M28 of `AUDIT_FINDINGS.md`).

The stated north star: **"in 90 days, ship a public beta that no serious learner-tool competitor can match on structure + AI + verifiability. In a year, sell it to teams."** (`docs/IMPROVEMENT_PLAN.md`, header.)

### 1.2 Doc-by-doc live intent (what a master plan should build on, not redo)

**`docs/ADVANCED_APP_ROADMAP.md` — the original vision doc.** Defines the five-layer product theory (content intelligence, personalization, execution/tracking, AI assistance, career/outcome alignment) and 16 features across 5 phases. Its Phases 1–2 and much of 4–5 (progress tracking, planner, topic-status lifecycle, adaptive revision, AI assistant, auth + cloud sync, dependency graph) are **already shipped** per `README.md` and the code (`src/pages/app/PlanPage.tsx`, `RevisePage.tsx`, `src/curriculum/DependencyGraph.tsx`, `QuizSession.tsx`, `StudyPlanner.tsx`, `spacedRepetition.ts`). Its remaining live intent is the *outcome layer*: career tracks, placement/interview mode, resource quality scoring, community/mentor layer, analytics (§7–9, 11, 14–16). It also carries the project's only explicit **"Risks to avoid" / rejection list**: no AI before tracking is solid, no content-heavy-without-actionability, no vague motivational recommendations, no giant single content file. A master plan should treat this doc as the vision source and *not* re-litigate its tech-stack suggestions (Firebase/Supabase, Gemini/OpenAI) — the shipped stack is FastAPI + Postgres + Groq (`README.md` Tech stack).

**`docs/FEATURE_BACKLOG.md` — ROI-ranked backlog, now partially stale.** Its guiding insight — "the data model is richer than the product" (stored-but-unsurfaced fields like `quiz_scores`, `weak_topic_ids`, `project_ideas`, `/curriculum/graph`, `is_superuser`) — has been **cashed in**: P0 #1–4 (planner, topic status, revision, dependency graph) and P1 #5–7 (quiz mode, project tracker, recommendations) all exist in `src/` and are advertised as shipped in `README.md`. What remains live: **P2 (career tracks #8, placement & interview mode #9)** and **P3 (admin CMS UI #10 — API shipped per `REMAINING_WORK.md`, UI deferred; analytics #12; resource quality scoring #13; community & mentor layer #14, flagged "likely last")**. A master plan should re-rank P2/P3, not re-derive P0/P1.

**`docs/IMPROVEMENT_PLAN.md` — the master execution plan (most load-bearing doc).** Phases 0–1 (safety net + public-beta blockers) are essentially **done** per `docs/REMAINING_WORK.md`. Live intent going forward:
- **Phase 2 (days 31–60):** graph viz polish, streak/heatmap, AI streaming, AI cited answers, full-text search, ⌘K palette, Playwright E2E, feature flags.
- **Phase 3 (days 61–90):** career-track pivot, FSRS adaptive revision, study planner v2, **Stripe billing (Free: 20 AI req/day; Pro: 200/day + streaming)**, digest emails, admin CMS UI, optional Android TWA.
- **Phase 4 (months 4–6):** cited AI tutor with memory, bring-your-own-materials (PDF → topic mapping), **verified skill credentials (Open Badges 3.0 after passing quiz + AI-proctored MCQ)**, public learn-in-public profiles, SSR/SSG + JSON-LD for SEO, OTel, SOC 2 Type I prep.
- **Phase 5 (months 7–12):** the teams/enterprise program — multi-tenant + RLS, SSO/SAML, SCIM, RBAC, audit log, BYOK AI, LTI 1.3, SCORM, SOC 2 Type II.
- **"Revolutionary bets"** (explicitly parked as differentiators): AI curriculum diffs over the DAG, persistent AI study partner, live study rooms, interviewer mode, course pipeline builder, study contracts with stakes, prerequisite audit of GitHub repos.

**`docs/AUDIT_FINDINGS.md` — the honest mirror.** Scores the product **6.2/10** ("strong MVP with a senior-quality auth core"), with category lows in Testing (4), Performance (5.5), and **Enterprise readiness (3)**. Its Critical/High findings are now closed (`REMAINING_WORK.md`), but two of its judgments should anchor any master plan: *"Innovation: 7 — prerequisite lattice + AI tutor + PWA is a real thesis; execution not yet enough to defend it"* and the "Notable strengths" list (refresh-token family reuse detection, AI proxy hardening, idempotent curriculum seed, prerequisite gating derivation) that must be preserved through any rebuild.

**`docs/REMAINING_WORK.md` — the live tracker (freshest doc).** All 4 Criticals and all 12 Highs are checked done; ~20 Mediums and 15 Lows remain (notably **M7 search, M13 feature flags, M18 E2E, M25 i18n, M22 BYOK AI**). Crucially, it lists **five items blocked on the owner**: rclone off-site backup target + restore drill (C2), `SENTRY_DSN` (H4), email provider creds (C3/H12 — password reset and verification emails currently *log instead of send*), the 30-day hard-purge cron (C4), and dual-secret rotation code (M21). It also records deliberate rejections: **React Query "deliberately skipped — sync layer is proven"**, and WYSIWYG admin editing deferred (API shipped).

**`docs/OPERATIONS.md` — production runbook.** Backup/restore scripts and SOPs exist, but the **restore-drill log is "pending — run the first drill"** and dual-secret rotation is documented-not-implemented. The deploy checklist marks email, Sentry, Redis, and Groq keys as unset-until-provided. Operationally, Lattice is *deployable* but not yet *deployed-and-drilled*.

**`docs/PRIVACY.md` — data-rights engineering reference.** Export (`GET /auth/me/export`) and soft-delete with 30-day grace (`DELETE /auth/me`) are shipped; the **hard-purge job is an unautomated TODO**, and the doc itself says user-facing privacy copy needs counsel review before launch.

**`README.md` — authoritative list of what exists today:** 4 tracks / 29 subjects, prerequisite gating, interactive DAG, topic-status lifecycle with cross-device sync, study planner, adaptive (spaced-repetition) revision, AI tutor + quiz per subject, project tracker, installable offline PWA, light/dark themes, JWT + Google OAuth + guest auth.

### 1.3 Explicitly planned vs. explicitly rejected (summary)

| Planned (uncontested, sequenced) | Rejected / deliberately deferred |
|---|---|
| Stripe billing, career tracks, FSRS revision (`IMPROVEMENT_PLAN.md` Ph3) | IITB-specific branding (`ADVANCED_APP_ROADMAP.md` brand section) |
| Open Badges credentials, BYO-materials, SSR/SEO (`IMPROVEMENT_PLAN.md` Ph4) | React Query (`REMAINING_WORK.md` deferred list) |
| Enterprise: multi-tenant, SSO, SCIM, LTI, SCORM, SOC 2 (`IMPROVEMENT_PLAN.md` Ph5) | Vague motivational AI recommendations (`ADVANCED_APP_ROADMAP.md` risks; `FEATURE_BACKLOG.md` #7) |
| Search, feature flags, E2E, i18n (`REMAINING_WORK.md` mediums) | Community layer until quality can be protected — "likely last" (`FEATURE_BACKLOG.md` #14) |
| Placement/interview mode (`FEATURE_BACKLOG.md` #9) | Firebase/Supabase stack suggestions (superseded by shipped FastAPI/Postgres, `README.md`) |

---

## 2. Content inventory (measured from `backend/curriculum/`)

### 2.1 The numbers

Computed directly from `backend/curriculum/content.json` (3.09 MB) and `backend/curriculum/spine.py`:

| Metric | Count |
|---|---|
| Tracks | **4** (Foundations, Core CS, AI & ML, Robotics — `spine.py` TRACKS) |
| Subjects | **29** (6 foundations, 9 core CS, 6 AI/ML, 8 robotics — `spine.py` SUBJECTS) |
| Prerequisite edges | **41** (`spine.py` validate_spine output formula) |
| Chapters | **253** (~8.7/subject) |
| Topics | **817** (22–34 per subject; e.g. `computer-systems` 34, `control-theory` 22) |
| Subtopics | **5,941** (each with its own 1–2-sentence note) |
| Total prose in topic+subtopic notes | **~269,000 words** (≈ a 900-page textbook) |
| Topic-level notes | 100% coverage — 0 of 817 topics missing notes; mean ~1,600 chars, min 1,125, max 2,337 |
| Topic-level resources | 198 links; **636 of 817 topics (78%) have no topic-level resource** |
| Subject-level resources | 163 curated links (MIT OCW, Stanford CS229, Missing Semester, etc.) |
| Textbooks | 116 annotated recommendations (~4/subject, with *why this book* commentary) |
| Project ideas | 145 (~5/subject, explicitly tiered Beginner → Intermediate → Portfolio) |
| Concepts | 469 (~16/subject) |
| Estimated study hours | 70–140 h/subject (`spine.py` `est_hours`) — ~2,900 h total curriculum |

### 2.2 What a topic actually contains

Schema per subject (`content.json`): `description`, `textbooks`, `concepts`, `outcomes`, `practice_focus`, `pitfalls`, `project_ideas`, `ai_world_connection`, `resources`, `chapters[]`. Each chapter: `title`, `summary`, `topics[]`. Each topic: `title`, `importance` (e.g. "high"), `notes` (markdown, ~1,600 chars), `subtopics[]` (each titled + noted), `resources[]` (external links, sparse).

The quality is genuinely high, not scaffold-level. Sample evidence: the `machine-learning` subject has 9 measurable outcomes ("Derive and implement linear and logistic regression from scratch, including the normal equations…"), 7 practitioner-grade pitfalls ("Data leakage: fitting scalers… on the full dataset instead of only the training fold"), tiered projects, and a 5-point `ai_world_connection` tying classical ML to LLMs, RAG, and robotics. This is curation an expert would sign.

**What a topic does *not* contain:** no hand-authored quiz bank (quiz mode is AI-generated at runtime via Groq — `README.md` "AI tutor + quiz mode"; `AUDIT_FINDINGS.md` strengths #4 describes the AI proxy), no exercises, no code sandboxes, no video, no original long-form lessons — the deep teaching is delegated to external links and textbooks.

### 2.3 Honest assessment: moat or gap?

**Moat-like:** The prerequisite DAG over 29 subjects with 41 edges plus ~269k words of consistent, opinionated, uniformly-schema'd notes is real editorial capital — it took serious effort and can't be trivially scraped into equal quality. The `outcomes`/`pitfalls`/`practice_focus`/`ai_world_connection` fields are the kind of structure competitors' course catalogs don't have, and they make excellent grounding context for the AI tutor (planned as "AI cited answers," `IMPROVEMENT_PLAN.md` Phase 2).

**Gap-like:** (a) It is a **map, not the territory** — Lattice tells you *what* to learn and *why*, then links out to MIT/Stanford to actually learn it; the learning loop's core minutes are spent off-platform. (b) **78% of topics lack topic-level resources**, so depth-of-linkage is uneven. (c) It is **static author-time content**: one 3.09 MB JSON seeded at boot (`AUDIT_FINDINGS.md` H11 — mitigated by the shipped content admin API + versioning, `REMAINING_WORK.md`, but the WYSIWYG editing UI is still deferred). (d) External links rot and course URLs change; nothing in the docs describes a link-checking or content-refresh process. (e) **Zero assessment content is owned**: every quiz question is generated fresh by an LLM, so assessment quality/consistency — the foundation of the "defensible credential" claim — currently has no ground truth.

Verdict: **the structure and curation are a genuine moat seed; the absence of owned practice/assessment content is the biggest content gap** between Lattice and the "credential" half of its own positioning statement.

---

## 3. Genuinely differentiated vs. table stakes

### Differentiated today

1. **The prerequisite DAG as a product mechanic, not a diagram.** Subjects are *hard-gated* until prerequisites complete (`README.md`; `src/curriculum/progress.ts` cited in `AUDIT_FINDINGS.md` strengths #12), and the DAG is rendered interactively (`src/curriculum/DependencyGraph.tsx`, `graphLayout.ts`). roadmap.sh draws maps; OSSU publishes an ordering; neither *enforces* it against your tracked mastery state. This is the brand ("Lattice") made mechanical.
2. **Cross-university curriculum synthesis with editorial voice.** One coherent spine "grounded in… MIT/Stanford/CMU/Berkeley + OSSU" (`spine.py` docstring) with per-subject outcomes/pitfalls/practice-focus/AI-connections (`content.json`) — more opinionated than a course marketplace, more detailed than an awesome-list.
3. **The closed learning loop.** Topic status (4 states + weak flags) → weak topics feed spaced-repetition revision (`src/curriculum/spacedRepetition.ts`, `RevisePage.tsx`) → AI quiz results persist to `quiz_scores` (`FEATURE_BACKLOG.md` data-model table) → recommendations (`RecommendationsCard.tsx`). Few competitors connect tracking → revision → assessment in one loop.
4. **AI tutor grounded in a structured curriculum, with real cost discipline.** Server-side model whitelist, prompt caps, per-user rate limits (`AUDIT_FINDINGS.md` strengths #4) and daily per-user cost quotas (H3, shipped — git log `750ec749`). The grounding corpus (269k words, per-topic) is what generic ChatGPT-wrapper tutors lack.
5. **Engineering quality as a latent differentiator:** rotating refresh-token families with reuse detection, fail-closed prod secrets, idempotent content seeding, offline PWA (`AUDIT_FINDINGS.md` Notable strengths; `README.md`) — an unusually solid base for a solo-scale project, relevant for the Phase-5 enterprise ambition.

### Table stakes (present, but not differentiating)

Auth (JWT + Google OAuth + guest), progress tracking, stre/heatmap-style dashboard components (`src/curriculum/ActivityHeatmap.tsx`), notes, light/dark themes, PWA installability, project idea lists, resource link lists, a study planner in its current heuristic form (`src/curriculum/planner.ts`). Every serious competitor has equivalents; these keep Lattice credible but win nothing.

---

## 4. Gap analysis: what a user cannot do on Lattice today

All claims about Lattice from cited repo files; competitor capabilities from general market knowledge (flagged as such).

| Capability a user lacks on Lattice | Who has it | Lattice evidence |
|---|---|---|
| **Write/run code in the product; auto-graded exercises** | Boot.dev, Codecademy, Brilliant (interactive problems), Coursera (graded assignments) | Content is notes + external links only (`content.json` schema §2.2); no sandbox/execution anywhere in `src/` or backend routes (`src/routes.tsx`) |
| **Consume original lessons (video or interactive) without leaving** | Coursera, Brilliant, Codecademy, Boot.dev | All deep teaching is external `resources[]` URLs and `textbooks` (`content.json`); README positions Lattice as roadmap + tracking + AI |
| **Earn a certificate/credential** | Coursera (certificates/degrees), Codecademy, Boot.dev | Open Badges 3.0 credentials are Phase 4 *plans* (`IMPROVEMENT_PLAN.md`); today mastery is self-reported status (`README.md` topic-status lifecycle) |
| **Pay for anything / subscribe** | All commercial competitors | Stripe billing is Phase 3, unshipped (`IMPROVEMENT_PLAN.md`; `REMAINING_WORK.md` Phase 2+ list) — zero revenue capability today |
| **Ask questions to humans; community, forums, mentors, cohorts** | Coursera forums, Boot.dev Discord, OSSU community, Codecademy forums | Community/mentor layer is P2/XL, "likely last" (`FEATURE_BACKLOG.md` #14); live study rooms are a parked "revolutionary bet" (`IMPROVEMENT_PLAN.md`) |
| **Use a native mobile app** | Coursera, Brilliant, Codecademy (iOS/Android) | PWA only (`README.md`); Android TWA is a 3-day *optional* Phase-3 item (`IMPROVEMENT_PLAN.md`); iOS install friction documented as open L15 (`REMAINING_WORK.md`) |
| **Search the curriculum full-text** | roadmap.sh, all content platforms | M7 open (`REMAINING_WORK.md`); "No search endpoint. Users will ask for it." (`AUDIT_FINDINGS.md` M7) |
| **Discover content via Google (SEO'd public content pages)** | roadmap.sh (massive SEO), OSSU (GitHub), Coursera | Subject content lives behind the SPA `/app` routes (`src/routes.tsx`); SSR/SSG + JSON-LD are Phase 4 plans (`IMPROVEMENT_PLAN.md`) |
| **Interview/placement prep (question banks, mock interviews)** | Boot.dev (job-focused), Codecademy career paths | Backlog P2 #9, unbuilt (`FEATURE_BACKLOG.md`); "interviewer mode" is a parked bet (`IMPROVEMENT_PLAN.md`) |
| **Learn anything outside CS/AI/Robotics; learn in another language** | Coursera (all domains), Brilliant (math/science) | 29 fixed subjects (`spine.py`); no i18n (M25 open, `REMAINING_WORK.md`) |
| **Streamed / cited AI answers** | (emerging table stakes for AI tutors) | Both are Phase-2 pending items (`REMAINING_WORK.md` Phase 2+ list) |
| **Reset password / verify email in production** *(operational, not design)* | everyone | Email sending is inert until `EMAIL_*` creds are supplied — "logged only" (`REMAINING_WORK.md` Needs-your-action; `OPERATIONS.md` checklist) |

Where Lattice is *ahead* of this set: enforced prerequisite gating, integrated spaced repetition, per-topic AI tutor grounding, and offline PWA — see §3.

---

## 5. The five biggest product risks on the path to a multi-million-dollar business

**R1 — The credential claim is currently unbacked (positioning risk).** The authoritative positioning promises "a defensible credential you can put on your résumé" (`IMPROVEMENT_PLAN.md`), but mastery today is a self-clicked status (`README.md` topic lifecycle) and all assessment is LLM-generated on the fly with no owned question bank (§2.2). Until Phase-4 verified credentials (Open Badges + proctored MCQ, `IMPROVEMENT_PLAN.md`) ship *with a trustworthy assessment layer*, the product's core differentiating promise is aspirational — and gating-by-honor-system also weakens the DAG mechanic itself. `AUDIT_FINDINGS.md` says it plainly: "execution not yet enough to defend" the thesis.

**R2 — Content maintenance and freshness burden on a single curator (moat decay risk).** The moat is 3.09 MB / ~269k words of hand-curated JSON (§2.1) in a field (AI/ML) that changes quarterly. 78% of topics lack resources, 361 external links can rot silently, there is no link-checking or refresh process in any doc, and the admin *editing UI* is still deferred (`REMAINING_WORK.md` deferred sub-items) — so updates remain JSON-file surgery. `AUDIT_FINDINGS.md` H11/M14 were mitigated (admin API + versioning shipped) but the *human* pipeline — who reviews, updates, and expands 29 subjects — is undefined. A stale curriculum kills the "modeled on MIT/Stanford" credibility fast.

**R3 — Map-not-territory: passive content vs. practice-first competitors (engagement/retention risk).** Users spend their actual learning minutes on MIT OCW, YouTube, and textbooks that Lattice links to (§2.2), returning only to tick statuses. Competitors that own the practice loop (Boot.dev's in-browser coding, Brilliant's interactive problems) own the habit — and the revenue. `ADVANCED_APP_ROADMAP.md` itself warned against "making the app too content-heavy without actionability." The shipped loop (status → revision → AI quiz) is the right skeleton, but without owned exercises/coding the daily-active use case is thin, which directly threatens the Phase-3 Pro-tier conversion thesis (paying for AI quota, `IMPROVEMENT_PLAN.md`).

**R4 — No distribution engine: SEO-less, community-less, mobile-light, competing with free (acquisition risk).** The closest substitutes are free (OSSU, roadmap.sh) and the best content Lattice links to is free (OCW). Meanwhile Lattice's own richest content is invisible to search engines (SPA behind `/app`; SSR/JSON-LD deferred to Phase 4, `IMPROVEMENT_PLAN.md`), there is no community loop (P2 "likely last", `FEATURE_BACKLOG.md` #14), no native mobile presence (TWA "optional", `IMPROVEMENT_PLAN.md` Phase 3), and full-text search is still an open Medium (M7, `REMAINING_WORK.md`). The single-category focus (29 CS/AI/robotics subjects, `spine.py`) further caps TAM: the growth plan is effectively "enterprise sales in year 1" (`IMPROVEMENT_PLAN.md` north star) sitting on a product with a 3/10 enterprise-readiness score (`AUDIT_FINDINGS.md` scorecard) — a wide gulf to cross with no organic top-of-funnel while crossing it.

**R5 — Zero revenue plumbing and unproven willingness-to-pay, with live AI unit-economics exposure (monetization risk).** There is no way to charge anyone today — Stripe is a Phase-3 plan (`IMPROVEMENT_PLAN.md`; `REMAINING_WORK.md`), and the proposed paywall (AI request quotas + streaming) monetizes exactly the features not yet proven sticky (R3). Meanwhile the AI tutor burns real Groq spend for free users (capped per-day per-user by H3, `REMAINING_WORK.md`, but still 100% cost / 0% revenue). Compounding this, production launch itself is gated on owner-side operational debt: email creds (password reset/verification currently log-only), Sentry DSN, off-site backup target + the never-run restore drill, GDPR hard-purge cron, and counsel review of privacy copy (`REMAINING_WORK.md` Needs-your-action; `OPERATIONS.md` drill log "pending"; `PRIVACY.md`). Every week these stay open is a week the monetization clock can't even start.

*(Runner-up risk, worth tracking: solo-founder bus factor — the cost/staffing plan assumes 2–3 engineers by Phase 3 (`IMPROVEMENT_PLAN.md` Cost & staffing snapshot) that don't currently exist.)*

---

## 6. Baseline for the master plan (one paragraph)

Lattice in July 2026 is a **well-engineered, content-rich, pre-revenue, pre-launch MVP**: the entire audit-remediation program (all Criticals + Highs) is done (`REMAINING_WORK.md`), the P0/P1 product loop from `FEATURE_BACKLOG.md` is shipped (`README.md`, `src/`), and the differentiators are real but under-defended (§3, `AUDIT_FINDINGS.md` Innovation note). The next master plan should therefore *not* re-plan foundations or the tracked-learning loop; it should (1) close the five owner-action operational gates to launch, (2) sequence Phase 2–4 of `IMPROVEMENT_PLAN.md` against the five risks above — with owned assessment/credentials (R1), a content-ops pipeline (R2), an owned practice loop (R3), an SEO/community distribution engine (R4), and billing (R5) as the risk-ordered spine — and (3) decide explicitly whether year-1 revenue comes from prosumer subscriptions or the Phase-5 enterprise program, because the current docs implicitly commit to both.
