# Lattice — Improvement Plan (Level-up Roadmap)

Companion to [`AUDIT_FINDINGS.md`](./AUDIT_FINDINGS.md). That doc lists what's wrong; this one lists what to build to make Lattice a defensible, enterprise-shaped product.

**North star:** in 90 days, ship a public beta that no serious learner-tool competitor can match on structure + AI + verifiability. In a year, sell it to teams.

**Positioning to converge on:**
> *"Lattice is the prerequisite-ordered study lattice for computer science, AI, and robotics. It gates advanced subjects behind mastery of their foundations, gives you an AI tutor for every topic, and turns learning into a defensible credential you can put on your résumé."*

---

## Phase 0 — This week (Safety net)

Zero product features. Just stop shipping known-broken states to real users. All items are half-day to one-day.

| ID | Item | Files | Effort |
|---|---|---|---|
| C1 | OAuth allow-list. Add `settings.ALLOWED_FRONTEND_ORIGINS`; validate `_frontend_origin` against it; on mismatch fall back to `settings.FRONTEND_URL`. Apply to `_oauth_error_redirect` too. | `backend/app/core/config.py`, `backend/app/api/v1/endpoints/auth.py:25-36, 319-328` | 0.5 d |
| C2 | Nightly `pg_dump` + off-site + restore drill. Add a `backup` service to `docker-compose.yml` that cron-runs `pg_dump | gzip | rclone copy` to S3/B2. Document restore SOP in `docs/OPERATIONS.md`. Do one live restore drill. | `docker-compose.yml`, new `scripts/backup.sh`, new `docs/OPERATIONS.md` | 1 d |
| H2 | Request-body caps. Add a Starlette middleware that rejects `Content-Length > 512 KB`. Add per-field Pydantic bounds: `notes: Dict[constr(max_length=200), constr(max_length=10_000)] = Field(max_items=1000)`. | new `backend/app/middleware/body_size.py`, `backend/app/schemas/progress.py`, `backend/app/main.py` | 0.5 d |
| H4 | Wire Sentry. Replace `src/lib/errorReporting.ts` stub. Add `sentry_sdk` to backend with FastAPI + SQLAlchemy integrations. Both sides gated on `SENTRY_DSN`. | `src/lib/errorReporting.ts`, `src/main.tsx`, `backend/app/main.py`, `backend/requirements.txt`, `.env.example` | 0.5 d |
| H5 | Nginx security headers. Add HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, and a report-only CSP. | `nginx.conf` | 0.5 d |
| H6 | Harden CI. Remove `|| true` from `mypy app`. Add `pip-audit` + `npm audit` steps. Add coverage gates: backend ≥ 60 %, frontend ≥ 20 % (ratchet up over time). | `.github/workflows/ci.yml` | 1 d |
| H7 | Route code-splitting. Convert every route component in `src/routes.tsx` to `React.lazy(() => import(...))` and wrap in `<Suspense fallback={<PageSkeleton/>}>`. | `src/routes.tsx`, new `src/components/PageSkeleton.tsx` | 0.5 d |
| H10 | Non-root nginx. Switch `Dockerfile.frontend` to `nginxinc/nginx-unprivileged:1.27-alpine` and change internal port from 80 → 8080; update `docker-compose.yml`. | `Dockerfile.frontend`, `nginx.conf`, `docker-compose.yml` | 0.25 d |
| M27–M28 | Docs cleanup. Fix README port drift (`README.md:25` → 3002). Add a "brand & positioning" section to `docs/ADVANCED_APP_ROADMAP.md` clarifying that Lattice is the shipping name; the IIT-Bombay-specific framing is aspirational content, not branding. | `README.md`, `docs/ADVANCED_APP_ROADMAP.md` | 0.5 d |

**Definition of done for Phase 0:** all four Criticals from `AUDIT_FINDINGS.md` closed (except C3/C4 which are Phase 1); Sentry catching errors; CI blocking on type/coverage; a nightly backup succeeded and a restore drill completed.

---

## Phase 1 — 30-day plan (Public-beta-ready)

Add the missing product blockers and the frontend refactor foundation. All items reference IDs from `AUDIT_FINDINGS.md`.

### Week 1 — Ship Phase 0

Complete every item in the table above.

### Week 2 — Missing product blockers

- **C3 — Password reset flow (3 d).** Add `POST /auth/password-reset/request` (sends email with signed token) and `POST /auth/password-reset/confirm`. Use Resend or Postmark for email; add `EMAIL_*` env vars. Rate-limit both endpoints (5/hour/IP). Add `password_reset_token` table with hashed token + expiry + jti (single-use).
- **H12 — Email verification (2 d).** Same infra. Add `POST /auth/verify-email/send` (auth required) and `GET /auth/verify-email/confirm?token=...`. On signup, send verification email. `is_verified` flips on confirm.

### Week 3 — Frontend refactor foundation

- **H1 — Split `AppDataContext` (2–3 d).** Break into `CurriculumContext`, `ProgressContext`, `SyncContext`, `InstallContext`. Introduce `useProgressSelector(selector, equalityFn)` for narrow subscriptions to progress. Every consumer that reads only `completed` no longer re-renders on note edits.
- **React Query (2 d).** Wrap `fetchTracks`, `fetchSubjectDetail`, `fetchProgress` with `@tanstack/react-query`. Kill manual retry loops in `AppDataContext.hydrateOnce`. Get free deduplication + stale-while-revalidate.

### Week 4 — Quality, cost, GDPR

- **M2 + M3 — Design-system primitives + skeletons (3 d).** Extract `Button`, `Card`, `Input`, `Textarea`, `Modal`, `Drawer`, `Skeleton`, `Chip`, `Badge`, `ProgressBar` under `src/ui/`. Replace inline Tailwind on the drawer, header, and dashboard.
- **H3 — AI usage tracking + quotas (2 d).** Add `ai_usage (user_id, day DATE, requests INT, tokens_in INT, tokens_out INT)`. In `ai.py`, before `call_groq_chat`, check today's totals; if over `AI_DAILY_TOKEN_CAP` or `AI_DAILY_REQ_CAP`, return 429 with clear message. After response, `INSERT ... ON CONFLICT DO UPDATE`.
- **M1 — Refactor `SubjectDrawer` (2 d).** Break into `SubjectHeader`, `ChapterList`, `TopicList`, `NotesPane`, `AiTutorTab`, `ResourceList`. Persist expand state to a per-user store so re-opening remembers.
- **H8 — Component tests (3 d).** Add React Testing Library. Cover: `ProtectedRoute`, `AppDataProvider` hydrate/merge, `Login` happy + failure, `SubjectDrawer` render + AI panel, prerequisite gating (`progress.ts`). Ratchet frontend coverage gate.
- **C4 — Account deletion + data export (3–5 d).** `DELETE /auth/me` (requires password re-entry) — soft-delete with 30-day grace, then hard-delete. `GET /auth/me/export` (returns JSON dump of user's progress + notes + quiz scores). Legal boilerplate in `docs/PRIVACY.md`.
- **H9 — Optimistic concurrency on progress (1 d).** Add `user_progress.version BIGINT NOT NULL DEFAULT 0`. Server increments on each write and returns it. Client sends `expected_version`; server returns 409 on mismatch, client re-hydrates and merges.
- **Secret-rotation SOP (0.5 d).** Document dual-secret verification in `docs/OPERATIONS.md`.

**End-of-Phase-1 state:** all Critical + all High from the findings doc closed. Sentry watching, backups running, password reset shipped, GDPR endpoints live, frontend refactored, coverage gates in effect. Public beta green-lit.

---

## Phase 2 — Days 31–60 (Product growth features)

Now build the differentiators. All are new features; every one is user-facing.

- **Dependency-graph visualization (3 wk).** Reactflow, GPU-canvas mode for larger graphs. Layout: Sugiyama layered per track. Click a node → drawer. Filter by track. Highlight the "unlock frontier" (subjects whose prereqs you already meet). This is the marketing hero shot.
- **Streak + heatmap (1 wk).** New table `study_session (user_id, day DATE, minutes INT, topics_completed INT[])`. Frontend heatmap card on the dashboard. `POST /events/study-tick` from the client every ~1 min the drawer is open.
- **AI streaming (3 d).** Convert `/ai/generate` to `text/event-stream`; use `httpx` streaming; forward chunks. Client uses `EventSource`. Users see the response typing in real time.
- **AI cited answers (3 d).** Prepend topic notes + chapter summary as context; ask the model to inline `[1]`, `[2]` citations mapped to a returned `citations: [{ source, url? }]` array. Render as footnote-style links.
- **Full-text search (3 d).** Add TSVECTOR columns on `subject.title`, `subject.description`, `topic.title`, `topic.notes`; GIN index. `GET /search?q=...`. Client palette with debounced input.
- **Command palette ⌘K (3 d).** Use `cmdk`. Actions: go to dashboard/curriculum, search subject, open subject by slug, toggle theme, open AI tutor.
- **CI E2E with Playwright (3 d).** Five journeys: guest → complete a topic; sign-up → verify email; login → open drawer → ask AI (mock Groq); prerequisite gating blocks the right subject; PWA install prompt.
- **Feature flags (2 d).** `feature_flag (key, enabled_for_users JSON, enabled_globally BOOL)` table. Backend `/config/flags` returns evaluated flags. Client `useFlag('planner_v2')` hook.

---

## Phase 3 — Days 61–90 (Personalization + monetization)

Turn the product from browsable into personal, and turn a subset of usage into revenue.

- **Career-track pivot (1 wk).** `profile.goal` is already stored (`placements|ai-ml|systems|research|startup`). Introduce a `subject_priority_rules (goal, subject_slug, weight)` table. Dashboard reranks subjects. "Continue where you left off" card uses `lastSubjectId`.
- **Adaptive revision (FSRS) (2 wk).** Add `topic_review (user_id, topic_id, state, difficulty, stability, retrievability, due_at)`. Nightly worker computes today's queue. New `/app/review` route. Quiz results feed the scheduler.
- **Study planner (basic, 2 wk).** Given `profile.weeklyHours` and the prerequisite graph, generate a per-week study plan. Simple heuristic first (topological order, weight by `est_hours`). Drag-and-drop reorder. Export ICS.
- **Stripe billing (1 wk).** Two tiers: Free (20 AI req/day, no streaming), Pro (200/day, streaming, priority). Webhook handler. Customer portal.
- **Digest email (3 d).** Weekly worker: "here's your streak, weak topics, next best subject." Batch send via Resend.
- **Content admin API + minimal admin UI (1 wk).** Behind `get_current_active_superuser`. `POST /admin/subjects/:slug` upserts JSON; server increments `content_version`; users see a soft "curriculum updated" banner on next hydrate. Minimal admin UI: subject list + JSON editor + version history.
- **TWA (Android install) (3 d, optional).** Wrap the PWA via Bubblewrap → APK. Submit to Play Store.

**End-of-Q1 state:** a shippable public product with a clear paid tier, a marketing hero (graph viz), and enough content workflow (admin CMS) to grow the catalog without redeploys.

---

## Phase 4 — Months 4–6 (Consolidation + credibility)

- **Cited AI tutor with per-subject memory** — persist conversation per `(user_id, subject_slug)` with user-visible retention control.
- **Bring your own materials** — user drops a PDF; the app maps it to the topic tree; auto-generates flashcards and quiz seeds. Uses a queue.
- **Verified skill credentials** — Open Badges 3.0 signed with a project key; issued after a passing quiz + one-shot AI-proctored MCQ set.
- **Public "learn in public" profile page** — opt-in shareable page with heatmap + credentials. SEO win.
- **SSR / SSG for `pages/marketing/*` + subject-detail pages** — public HTML for organic search. `vite-plugin-ssr` or a small Astro sidecar.
- **JSON-LD `Course` / `LearningResource`** structured data on subject pages.
- **OG per subject** — dynamic `og:image` per subject via a `@vercel/og`-equivalent.
- **Web-vitals reporting** — send LCP/CLS/INP from real users to a `POST /events/webvitals` endpoint; dashboard the p75.
- **OpenTelemetry** — HTTP + DB traces via `opentelemetry-instrumentation-fastapi` and `opentelemetry-instrumentation-sqlalchemy`. Ship to a hosted collector.
- **SOC 2 Type I prep started** — bring in a compliance vendor; wire audit logging.

---

## Phase 5 — Months 7–12 (Teams / enterprise)

This is a program, not a task list. ~2-3 engineers for a quarter.

- **Multi-tenant schema** — add `tenant_id` (nullable → NOT NULL) to `user`, `user_progress`, `study_session`, and `subject` (later, for org-scoped catalogs). RLS in Postgres.
- **SSO** — SAML 2.0 + OIDC via `python-saml` / Authlib. Enforced per tenant.
- **SCIM 2.0 provisioning.**
- **RBAC** — roles: owner, admin, member, guest. Add `tenant_membership (user_id, tenant_id, role)`.
- **Audit log** — `audit_event (tenant_id, actor_user_id, event, target, at)`; append-only.
- **Admin console** — user management, license usage, content management, spend dashboard.
- **Data residency** — deploy per-region (EU, US) with tenant pin.
- **BYOK AI** — tenant-level `ai_provider (kind, endpoint, api_key)`; router picks Azure/Bedrock/Groq/self-hosted.
- **LTI 1.3** for universities.
- **SCORM export** for corporate L&D.
- **SOC 2 Type II** audit.
- **Uptime page + SLO + error budget.**
- **DPA template + vendor security questionnaire template** in `docs/legal/`.

---

## Cross-cutting: R&D backlog (bench for slow weeks)

**Small (≤ 1 day each), do in idle time:**

- Add `React.lazy` — done in Phase 0.
- Add skeletons — done in Phase 1.
- Extract primitives — done in Phase 1.
- Turn on `tsconfig` `strict` behind incremental `// @ts-strict-ignore`.
- Add composite indexes on `refresh_token(user_id, revoked)` and `(family_id)`.
- Add `CHECK subject.difficulty BETWEEN 1 AND 5`.
- Add `user.deleted_at TIMESTAMPTZ NULL` for soft delete.
- Add `beforeunload` flush for pending progress.
- Introduce a typed `ApiError` class in `src/api.ts` replacing string throws.
- Add `usePrefersReducedMotion` at the app root; gate all `motion` usage.
- Self-host Inter + JetBrains Mono via `@fontsource/*`.
- Add ADR log (`docs/adr/`).
- Add pre-commit (ruff, black, prettier, `tsc --noEmit`).
- Move root screenshots into `docs/screenshots/`.
- Remove `annotated-doc` dep.
- Remove `is_superuser` or wire it up (whichever).
- Add breadcrumbs on `/app/curriculum/:slug`.

**Revolutionary bets (differentiators competitors can't easily copy):**

1. **AI-generated personal curriculum diffs.** "Given your progress and goal, here's what to skip, what to add, and why." The model reasons over the prerequisite DAG and the completion set.
2. **Persistent AI study partner with memory** — see Phase 4.
3. **Live study rooms** — WebRTC + shared cursor on a topic; the tutor summonable into the room.
4. **Interviewer mode** — the tutor conducts a mock interview on a subject, scores it, produces a "what you missed" report.
5. **Course pipeline builder** — user chains topic prompts into a sequenced course they'll follow with AI tutoring.
6. **Study contract** — user commits to X hours/week, deposits a stake, gets it back on adherence.
7. **Prerequisite audit for GitHub repos** — paste any repo; the app infers required subjects and tells the user what to learn first.

---

## Prioritized action list (single-file version of the roadmap)

Legend: **★★★** ship this week · **★★** ship this month · **★** ship this quarter.

| ID | Item | Sev | Effort | Priority |
|---|---|---|---|---|
| C1 | OAuth allow-list | Critical | 0.5 d | ★★★ |
| C2 | Nightly backup + restore drill | Critical | 1 d | ★★★ |
| H2 | Request-body caps | High | 0.5 d | ★★★ |
| H4 | Sentry wire-through | High | 0.5 d | ★★★ |
| H5 | Nginx security headers | High | 0.5 d | ★★★ |
| H6 | Harden CI (mypy, coverage, audits) | High | 1 d | ★★★ |
| H7 | Route code-splitting | High | 0.5 d | ★★★ |
| H10 | Non-root nginx | High | 0.25 d | ★★★ |
| M27–M28 | Docs drift + brand clarity | Med | 0.5 d | ★★★ |
| C3 | Password reset | Critical | 3 d | ★★ |
| C4 | Account deletion + data export | Critical | 3–5 d | ★★ |
| H1 | Split `AppDataContext` | High | 2–3 d | ★★ |
| H3 | AI cost tracking + quotas | High | 2 d | ★★ |
| H8 | Critical-path component tests | High | 3 d | ★★ |
| H9 | Progress optimistic concurrency | High | 1 d | ★★ |
| H11 | Content admin API + versioning | High | 5–10 d | ★★ |
| H12 | Email verification | High | 2 d | ★★ |
| M1 | `SubjectDrawer` refactor | Med | 2 d | ★★ |
| M2 | Design-system primitives | Med | 3 d | ★★ |
| M3 | Skeletons | Med | 1 d | ★★ |
| M8 | Sync → async auth handlers | Med | 1–2 d | ★★ |
| M11–M12 | Admin path + gate | Med | 2 d | ★★ |
| Large | Dependency-graph viz | Product | 2–3 wk | ★ |
| Large | Study planner | Product | 2 wk | ★ |
| Large | Adaptive revision | Product | 2 wk | ★ |
| Large | Career-track pivot | Product | 1 wk | ★ |
| Large | Admin CMS | Ops | 2–3 wk | ★ |
| Large | Stripe billing | Monetization | 1 wk | ★ |
| Large | Multi-tenant + SSO + SCIM | Enterprise | Q4 program | ★ |

---

## Cost & staffing snapshot

- **Phase 0 (this week):** 1 engineer, ~3 focused days total. No new services needed except Sentry (free tier) and a backup target (~$1/mo B2).
- **Phase 1 (30 days):** 1–2 engineers. Add Resend or Postmark for email (~$0–20/mo). Backend memory / Postgres unchanged.
- **Phase 2 (days 31–60):** 2 engineers. Add Reactflow license check (open-source Pro tier optional).
- **Phase 3 (days 61–90):** 2–3 engineers + a designer for the planner/graph UX. Stripe integration; expect Groq spend to rise — the cost cap you shipped in Phase 1 makes this predictable.
- **Phase 4 (months 4–6):** 3 engineers + a compliance advisor.
- **Phase 5 (months 7–12):** 3+ engineers, 1 solutions eng, and legal review.

## How to work this doc

- Ship **top-down**. Do not skip Phase 0 — the safety-net items compound.
- Update this doc as items ship (`~~C1 done in #123~~`) so it doubles as a changelog.
- When adding a feature not on this list, ask: does it move the needle on the north star? If not, defer.
- Every new feature should reference `AUDIT_FINDINGS.md` if it closes an item, or state which of the "differentiator bets" it advances.
