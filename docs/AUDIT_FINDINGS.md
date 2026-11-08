# Lattice — Audit Findings (Current Problems)

Snapshot of everything the codebase is doing wrong, from a full-stack production audit. Every finding is cited by `file:line` so you can jump straight to the code. The companion doc [`IMPROVEMENT_PLAN.md`](./IMPROVEMENT_PLAN.md) describes what to do about it.

**Overall score: 6.2 / 10** — a strong MVP with a senior-quality auth core, held back by a monolithic client context, near-zero UI tests, an OAuth open-redirect surface, and no backup/observability story.

## Scorecard

| Category | Score | Why |
|---|---|---|
| Product clarity / vision | 6 | Brand split ("Lattice" vs. "IIT Bombay CSE Roadmap" in `docs/ADVANCED_APP_ROADMAP.md`) unresolved. |
| Architecture | 7 | Clean layering; one monolithic client context is the main defect. |
| Frontend engineering | 6.5 | Modern stack, thoughtful auth plumbing; missing code-splitting, tests, skeletons, virtualization. |
| Backend engineering | 8 | Solid FastAPI patterns, real security hygiene, good migrations. |
| Database design | 7.5 | Correct types, cascades, uniques; missing composite indexes and a content-versioning story. |
| Security | 6.5 | Auth core excellent; OAuth origin trust, no request-size caps, `is_superuser` unenforced, secrets-rotation undocumented. |
| Performance | 5.5 | No code-splitting, no memoized selectors, no virtualization, no perf budget. |
| Scalability | 6 | Ready for ~10 k MAU; sync auth handlers block the loop; progress writes are last-write-wins. |
| Developer experience | 7 | Fast local boot, good `.env.example`, but no coverage gates, no pre-commit, no ADRs. |
| Maintainability | 6 | 4.5 k LOC is lean, but `AppDataContext` and `SubjectDrawer` will fight change; docs drift is starting. |
| Testing | 4 | Backend tests exist; frontend has 2 files and zero component tests. No E2E. |
| Documentation | 6 | README accurate; product docs strong; ops/deploy docs missing. |
| Innovation | 7 | Prerequisite lattice + AI tutor + PWA is a real thesis; execution not yet enough to defend it. |
| Enterprise readiness | 3 | No SSO, RBAC, audit logs, tenancy, SLA, DPA. |

## Critical (4) — ship-blockers for real users

- **C1 — OAuth open-redirect / origin trust.** `backend/app/api/v1/endpoints/auth.py:25-36` (`_frontend_origin`) reads `Origin`/`Referer` with no allow-list; the derived origin is used at `auth.py:319-321` to build the OAuth success redirect containing the exchange code. An attacker who controls `Referer` on a crafted `/api/v1/auth/google/callback` request can capture the exchange code and take over the account.
- **C2 — No DB backup / restore.** `docker-compose.yml:19-20` names a volume; no `pg_dump`, no off-site copy, no restore drill. One `docker compose down -v` = all user data gone.
- **C3 — No password reset flow.** No route, no email delivery. A forgotten password today means account loss.
- **C4 — No account deletion / data export.** GDPR/DPA blocker for any EU/UK/CA user.

## High (12)

- **H1 — `AppDataContext` monolith.** `src/context/AppDataContext.tsx` (342 LOC) owns curriculum + progress + PWA install + sync in one context with one memoized value; every consumer re-renders on any change.
- **H2 — No request-body caps.** All `POST` routes accept unbounded JSON. `notes: Dict[str,str]` in `backend/app/schemas/progress.py` has no `max_items` / `max_length`. A user can post 50 MB.
- **H3 — No AI cost accounting.** `RATE_LIMIT_AI = 20/minute` per user (`backend/app/core/config.py:187`) is the only meter; no daily/monthly cap, no cost-based (input+output tokens) rate limit. Burnable spend on Groq.
- **H4 — No error monitoring.** `src/lib/errorReporting.ts` is a console-only stub; backend has no Sentry/GlitchTip. Production errors are invisible.
- **H5 — No security headers.** `nginx.conf` sets neither CSP, HSTS, X-Frame-Options, X-Content-Type-Options, nor Referrer-Policy.
- **H6 — CI is soft.** `.github/workflows/ci.yml:48-49` runs `mypy app || true` (non-blocking). No coverage gates. No `pip-audit`/`npm audit`/CodeQL.
- **H7 — No route code-splitting.** `src/routes.tsx` uses static imports everywhere; initial JS bundle includes Landing, About, Auth, Dashboard, Curriculum, SubjectDrawer, AiTutorPanel, and the `motion` runtime.
- **H8 — Near-zero UI tests.** Only `src/api.test.ts` and `src/lib/safeHref.test.ts`. Zero React component tests, zero E2E in CI. Any refactor is unsafe.
- **H9 — Progress last-write-wins.** `backend/app/api/v1/endpoints/progress.py` has no version field, no ETag, no `If-Match`. Two devices open at once → the later save wipes the earlier one.
- **H10 — Nginx frontend runs as root.** `Dockerfile.frontend` has no `USER` directive and uses the default `nginx:1.27-alpine` image (root by default).
- **H11 — Content bundled with release.** `backend/curriculum/content.json` (~3 MB, single file) + `spine.py` are seeded at boot. Editing curriculum = writing JSON + redeploying. `docs/FEATURE_BACKLOG.md` #11 explicitly calls this out.
- **H12 — No email verification / no email delivery at all.** `User.is_verified` column exists (`backend/app/models/user.py`) but nothing sets it; no SMTP config in `.env.example`.

## Medium (28)

- **M1 — `SubjectDrawer` mixed concerns.** `src/curriculum/SubjectDrawer.tsx` (385 LOC) renders chapters, topics, resources, notes form, and AI tutor in one component.
- **M2 — No design-system primitives.** Every `<button>`, `<input>`, `<Card>` re-derives the same Tailwind combos.
- **M3 — No skeletons anywhere.** Loaders are `Loader2` spinners; SubjectDrawer opens to a spinner instead of a skeleton.
- **M4 — `motion` library likely oversized.** Framer Motion 12.x is a prod dependency; grep shows minimal use (~15 sites, mostly in SubjectDrawer).
- **M5 — Google Fonts external.** `index.html` loads Inter + JetBrains Mono from Google's CDN (perf + privacy leak).
- **M6 — No image optimization strategy.** No WebP/AVIF, no `<img loading="lazy" decoding="async" width height>` audit.
- **M7 — No search endpoint.** Users will ask for it. No TSVECTOR + GIN, no full-text.
- **M8 — Sync auth handlers in an async app.** `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/upgrade` are `def`, not `async def` (`backend/app/api/v1/endpoints/auth.py:59-213`). Each request blocks a threadpool worker.
- **M9 — No service layer.** `upgrade_guest` router at `auth.py:178-213` calls `crud.user.upgrade_guest` + `crud.refresh_token.revoke_all_for_user` in sequence with no transaction. A crash between the two leaves inconsistent state.
- **M10 — No API versioning strategy** beyond the `/v1/` prefix. No sunset path documented for future `/v2/`.
- **M11 — `is_superuser` unenforced.** Column exists on `User`; `get_current_active_superuser` (`backend/app/api/deps.py:43-50`) is defined but used by nobody.
- **M12 — No admin path.** No `/admin/*` router, no admin UI, so content edits require redeploys and user support is manual.
- **M13 — No feature flags.** Everything ships to everyone.
- **M14 — No content versioning.** No `content_version` on `Subject`; can't answer "what version of the curriculum did this user complete?" `seed_curriculum.py` will silently prune topics that other users completed.
- **M15 — `annotated-doc==0.0.4`** in `backend/requirements.txt` appears unused.
- **M16 — Non-strict TS.** `tsconfig.json` lacks `strict`, `noImplicitAny`, `noUnusedLocals`, `noFallthroughCasesInSwitch`.
- **M17 — Non-blocking mypy** (see H6).
- **M18 — No E2E in CI.** `.playwright-mcp/` directory suggests past local Playwright runs; nothing in `.github/workflows/`.
- **M19 — Magic numbers.** 700, 1000, 1400 ms retries/debounces in `src/context/AppDataContext.tsx:219, 246`. `AI_PROMPT_MAX_CHARS=4000` is at least in config.
- **M20 — No `beforeunload` flush.** 1 s debounce in `AppDataContext.tsx:244-246`; a fast tab-close loses the last-second edit until next hydrate merges it back.
- **M21 — No secret-rotation SOP.** Rotating `SECRET_KEY` invalidates all JWTs; no documented dual-secret verification window.
- **M22 — No BYOK for AI.** Enterprises will want Azure OpenAI / Bedrock with their own key.
- **M23 — No structured business events.** Only HTTP access logs; no `event="topic.completed"` stream for analytics.
- **M24 — No OpenTelemetry / no metrics.** No Prometheus, no distributed tracing.
- **M25 — No i18n framework.** All UI strings are inline JSX.
- **M26 — Playwright-artifact hygiene.** Per git status: 40+ `.playwright-mcp/*.yml` files marked deleted; folder is now `.gitignore`d, but the fact they were ever committed suggests missing dev-hygiene checklist.
- **M27 — Docs drift.** `README.md:25` says "frontend 3000"; `package.json:7` runs on port 3002.
- **M28 — Brand split.** `docs/ADVANCED_APP_ROADMAP.md` positions the product as "IIT Bombay CSE Roadmap"; README brands it as "Lattice". Which is authoritative?

## Low (15)

- **L1 — Root-level PNGs.** `curriculum-v2.png`, `deep-*.png`, `gating-v2/3/4.png`, `subject-drawer.png`, etc. Untracked (per `.gitignore /*.png`) but noisy in dev checkouts. Move to `docs/screenshots/`.
- **L2 — `Markdown.tsx` supports only inline formatting.** No headings, blockquotes, tables, code fences. Model responses with code fences render as plain text.
- **L3 — No breadcrumbs** on `/app/curriculum/:slug`.
- **L4 — No command palette (⌘K).**
- **L5 — No keyboard shortcuts** (`?` help, `/` search, `g d` dashboard, `g c` curriculum).
- **L6 — No `robots.txt` audit.** Present per infra sweep; verify content.
- **L7 — No release automation.** Version stays `0.1.0`; no tags.
- **L8 — No CHANGELOG.md.**
- **L9 — No CONTRIBUTING.md.**
- **L10 — OpenAPI publicly exposed** at `/api/v1/openapi.json`. Informational only; consider gating in prod.
- **L11 — `WEB_CONCURRENCY=2` default** in `Dockerfile` / `docker-compose.yml:59` is low; tune to `2 × CPU + 1`.
- **L12 — No LICENSE file check.** Verify presence at repo root.
- **L13 — Two `as any` casts** in `src/curriculum/AiTutorPanel.tsx:20, 22` to inspect error message shape.
- **L14 — Undocumented `exhaustive-deps` disable** at `src/context/AppDataContext.tsx:284` (in `handleReset`) — reason not commented.
- **L15 — `beforeinstallprompt` not intercepted on iOS.** Native Safari behavior; document.

## Notable strengths (preserve during any refactor)

1. **Single-flight refresh with session epoch** — `src/api.ts:106-137` and `sessionEpoch` at line 48; prevents dead-session resurrection.
2. **Refresh-token family + reuse detection** — `backend/app/api/v1/endpoints/auth.py:128-158`; on reuse of a revoked token, the whole family is nuked as a breach response.
3. **OAuth exchange-code handoff with jti single-use** — `auth.py:216-240`, `backend/app/models/oauth_exchange.py:6-18`.
4. **AI proxy hardening** — server-side model whitelist (`backend/app/core/config.py:225-231`, `resolve_ai_model`), 4000-char prompt cap, upstream error suppression, per-user rate limiting (`backend/app/api/v1/endpoints/ai.py:66-117`).
5. **Fail-closed prod secrets** — `backend/app/core/config.py:78-93` refuses to boot in production without stable `SECRET_KEY`/`SESSION_SECRET_KEY`.
6. **Request-ID correlation** via structlog contextvars in `backend/app/middleware/request_id.py`; every log line for a request is correlated.
7. **Idempotent, ID-preserving curriculum seed** — `backend/seed_curriculum.py` reconciles by natural key (slug/title/name) and warns on prunes that orphan progress.
8. **Per-user localStorage namespacing** — `src/hooks/usePersistentState.ts`.
9. **Service-worker `/api/` bypass** — `public/service-worker.js` explicitly excludes API traffic from cache.
10. **No-FOUC theme bootstrap** — inline script in `index.html:43-55`.
11. **Merge-on-hydrate progress reconciliation** — `src/context/AppDataContext.tsx:182-208`.
12. **Prerequisite gating** — `src/curriculum/progress.ts:33-41`, clean functional derivation.

## How to verify

Every finding above resolves to a citable location. To sanity-check the report:

1. `_frontend_origin` open-redirect → read `backend/app/api/v1/endpoints/auth.py:25-36` + `319-321`.
2. `AppDataContext` monolith → read `src/context/AppDataContext.tsx` end-to-end.
3. Refresh-token family reuse detection → `backend/app/api/v1/endpoints/auth.py:128-158`.
4. AI proxy hardening → `backend/app/api/v1/endpoints/ai.py` + `backend/app/core/config.py:200-231`.
5. Progress last-write-wins → `backend/app/api/v1/endpoints/progress.py` + `backend/app/crud/progress.py` (no version field).
6. CI non-blocking mypy → `.github/workflows/ci.yml:48-49`.
7. No route code-splitting → `src/routes.tsx` (no `React.lazy`).
8. No component tests → `ls src/**/*.test.tsx` returns nothing beyond `api.test.ts` and `safeHref.test.ts`.
9. Nginx runs as root → `Dockerfile.frontend` has no `USER` directive.
10. No DB backup → nothing in `docker-compose.yml`, `Dockerfile*`, or `backend/` runs `pg_dump`.
11. Docs drift → `README.md:25` vs `package.json:7`.
12. Brand split → `grep -R "IIT Bombay" docs/`.

If any anchor above becomes stale after a fix ships, re-audit that section only.
