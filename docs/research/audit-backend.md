# Lattice Backend & Platform Architecture Audit

**Scope:** `backend/` (FastAPI + SQLAlchemy + Alembic + PostgreSQL), plus repo-root `docker-compose.yml`, `Dockerfile`, `nginx.conf`, `.github/workflows/ci.yml`.
**Date:** 2026-07-18. Branch: `audit-remediation`. This audit builds on the already-completed Phase 0/1 remediation work (see `docs/REMAINING_WORK.md`) and looks forward to commercialization.

---

## 1. Current Architecture Map

### 1.1 Application skeleton

- **Entry point:** `backend/app/main.py` — FastAPI app with optional Sentry init (`_init_sentry`, gated on `SENTRY_DSN`), slowapi limiter + 429 handler registration, a global exception handler that never leaks internals, and middleware in order (innermost→outermost): `SessionMiddleware` (Authlib OAuth state cookie), CORS, `BodySizeLimitMiddleware` (512 KB cap, `app/middleware/body_size.py`), `RequestIDMiddleware` (`app/middleware/request_id.py` — request-id binding into structlog contextvars + one access-log line per request).
- **Health:** `/health` (liveness, no DB) and `/readyz` (DB `SELECT 1`, reports `ai_configured` and `rate_limit_store`) in `app/main.py:94-123`.
- **Router:** `app/api/v1/api.py` mounts five routers: `auth`, `curriculum`, `progress`, `ai`, `admin` under `/api/v1`.
- **Config:** `app/core/config.py` — pydantic-settings with fail-closed production secrets (`_validate_secrets` raises if `SECRET_KEY`/`SESSION_SECRET_KEY` are missing/placeholder when `IS_PRODUCTION`), comma-separated env parsing for CORS/admin emails/model whitelist, `DATABASE_URL` normalization (`postgres://` → `postgresql://`).
- **Logging:** `app/core/logging.py` — structlog, JSON renderer in production, console in dev.

### 1.2 Endpoints (complete inventory)

| Router | Endpoints | File |
|---|---|---|
| auth | `POST /register`, `/login`, `/access-token` (Swagger form), `/refresh`, `/logout`, `/guest`, `/upgrade`, `/exchange`; `GET /me`; `POST /password-reset/request`, `/password-reset/confirm`; `POST /verify-email/send`, `GET /verify-email/confirm`; `GET /me/export` (GDPR), `DELETE /me` (soft delete); `GET /google/login`, `/google/callback` | `app/api/v1/endpoints/auth.py` |
| curriculum | `GET /tracks`, `/subjects`, `/subjects/{slug}`, `/graph` (all public, read-only) | `app/api/v1/endpoints/curriculum.py` |
| progress | `GET /me`, `POST /me` (full replace), `PATCH /me` (field-level merge), `POST /reset` | `app/api/v1/endpoints/progress.py` |
| ai | `POST /generate` (tutor), `POST /quiz` (structured JSON quiz) | `app/api/v1/endpoints/ai.py` |
| admin | `GET /subjects`, `GET /subjects/{slug}/content`, `PUT /subjects/{slug}/content` (superuser-only via router-level dependency) | `app/api/v1/endpoints/admin.py` |

### 1.3 Auth flow (JWT + refresh rotation + Google OAuth + guest)

This is the most mature subsystem and is genuinely well-built:

- **Access tokens:** HS256 JWTs (`ALGORITHM = "HS256"`, `app/core/security.py`), 30-min TTL, `type: "access"` claim checked in `app/api/deps.py:get_current_user`, which also does a per-request DB lookup of the user and checks `is_active`.
- **Refresh tokens:** opaque `secrets.token_urlsafe(48)` values, stored as SHA-256 hashes (`app/models/refresh_token.py`), 30-day TTL. **Rotation with theft detection:** `POST /auth/refresh` revokes the presented token and issues a new one in the same `family_id`; presenting an already-revoked token triggers `revoke_family` — the entire chain is killed (`app/api/v1/endpoints/auth.py:196-226`, `app/crud/refresh_token.py:68-73`).
- **Google OAuth:** Authlib OIDC client registered only when credentials exist (`app/core/oauth.py`). The callback (`auth.py:527-586`) trusts email only when `email_verified`, refuses to silently link a Google login onto an existing *password* account (`account_exists_use_password`), and hands the SPA a **90-second single-use exchange code** (JWT with a `jti` recorded in `oauth_exchange_code`, deleted atomically on consume — `app/crud/oauth_exchange.py:18-25`) rather than putting tokens in the redirect URL. Open-redirect defense: `_frontend_origin` only honors Origin/Referer if it is on `settings.allowed_frontend_origins` (`auth.py:27-47`, `config.py:201-240`).
- **Guest mode:** `POST /auth/guest` creates a synthetic user (`guest-<hex>@roadmap.local`, `app/crud/user.py:37-46`); `/auth/upgrade` attaches real credentials in place so the user id (and progress) is preserved, then revokes all guest refresh tokens.
- **Email flows:** password reset (C3) and verification (H12) use single-use hashed tokens with purpose scoping (`app/models/email_token.py`, `app/crud/email_token.py` — atomic `UPDATE ... WHERE used_at IS NULL ... RETURNING` consume). No account enumeration (uniform 202). Admin bootstrap: `ADMIN_EMAILS` auto-promotes only *verified* emails (`_maybe_promote_admin`, `auth.py:70-84`).
- **Passwords:** bcrypt with explicit 72-byte truncation handling (`security.py:59-74`).

### 1.4 Rate limiting

`app/core/limiter.py` — slowapi with in-memory store by default, Redis store when `REDIS_URL` is set (compose sets `redis://redis:6379/0`). Auth/email routes are keyed per-IP; AI routes use `user_or_ip_key` (decodes the bearer token so an abusive account behind a NAT can't hide). Limits are config-driven: `RATE_LIMIT_AUTH=10/minute`, `GUEST=20/hour`, `AI=20/minute`, `QUIZ=8/minute`, `EMAIL=5/hour` (`config.py:184-191`).

**Defect:** `TRUST_PROXY_HEADERS` is declared in `config.py:121` and set to `"true"` in `docker-compose.yml:55`, but **nothing consumes it** (grep confirms only config/env references). `entrypoint.sh` starts gunicorn without `--forwarded-allow-ips`, so behind the nginx proxy (`nginx.conf` `location /api/`) `request.client.host` is the *proxy's* IP — every visitor shares one per-IP rate-limit bucket, and the first burst of signups will 429 the entire site. This is a launch-blocking bug, cheap to fix (set `FORWARDED_ALLOW_IPS` / uvicorn `proxy_headers`).

### 1.5 AI integration (Groq)

All in `app/api/v1/endpoints/ai.py`:

- `call_groq_chat` — a bare httpx POST to `settings.GROQ_API_URL` (OpenAI-compatible chat completions), new `AsyncClient` per request, 30 s timeout.
- Hardening: server-side system prompts (`TUTOR_SYSTEM_PROMPT`, `QUIZ_SYSTEM_PROMPT`), server-side model resolution against a whitelist (`settings.resolve_ai_model`, `config.py:320-326`), prompt char cap (4000), output token caps, upstream error text logged but never returned (`_groq_or_502`).
- **Quota system (H3):** per-user per-UTC-day counters in `ai_usage` (composite PK `(user_id, day)`, `app/models/ai_usage.py`), accumulated via `INSERT ... ON CONFLICT DO UPDATE` (`app/crud/ai_usage.py:26-47`). `_enforce_daily_quota` checks request + token caps before each call and 429s with `Retry-After` to UTC midnight (`ai.py:94-118`).
- **Quiz:** JSON-mode request, tolerant extraction (`_extract_json_object`), per-question Pydantic validation with drop-don't-fail semantics, one retry keeping the larger parse (`ai.py:253-327`).

### 1.6 Content admin + versioning

- `app/api/v1/endpoints/admin.py` (superuser-gated) exposes GET/PUT of a subject's authored content in a round-trippable shape (`app/services/content.py:subject_content_out`).
- `app/services/content.py:upsert_subject_content` reconciles the chapter→topic→subtopic→resource tree **in place by natural key (title)** so integer topic ids survive edits — critical because learner progress keys on `topic:<id>`. Partial-by-key semantics (`exclude_unset`), duplicate/blank title validation (`validate_content_titles`), and `content_version` bump with an `expected_version` optimistic-concurrency 409 guard (`admin.py:78-116`).
- Note: versioning is a **bare integer counter** — there is no revision history, no record of *who* edited or *what changed*, and no rollback.

### 1.7 Seeding pipeline

- `backend/curriculum/spine.py` — the deterministic 4-track/29-subject spine with prerequisite edges and a `validate_spine()` topological check.
- `backend/curriculum/content.json` (~35 k lines) — LLM-authored per-subject content.
- `backend/seed_curriculum.py` — idempotent natural-key reconciliation (same algorithm as the admin service, deliberately duplicated per its docstring), with created/updated/pruned stats and an orphaned-progress warning.
- `backend/entrypoint.sh` — `alembic upgrade head` then optional `SEED_ON_START` seed, then gunicorn with 2 `UvicornWorker`s. Compose (`docker-compose.yml`) wires Postgres 16 + Redis 7 + backend + nginx frontend + an opt-in rclone backup sidecar (C2).

### 1.8 CI

`.github/workflows/ci.yml`: ruff, mypy (non-blocking ~90-error baseline), `pip-audit`, real-Postgres migrate + seed, pytest with an **80% coverage gate**, npm audit (prod deps), both Docker images built. Tests run against real Postgres with savepoint-rollback isolation (`tests/conftest.py`). This is a solid quality floor for a team of one.

---

## 2. Data Model Assessment

### 2.1 What exists (migrations 001–011, `backend/alembic/versions/`)

`user`, `user_progress`, `refresh_token`, `oauth_exchange_code`, `email_token`, `ai_usage`, and the curriculum tree (`track`, `subject`, `chapter`, `topic`, `subtopic`, `resource`, `prerequisite`). All FKs are indexed and `ondelete="CASCADE"` throughout; timestamps via `TimestampMixin` (`app/db/base_class.py`).

### 2.2 The single-blob progress model is the main constraint

`user_progress` is **one row per user with nine JSON columns** (`app/models/progress.py`): `completed_item_ids`, `notes` (up to 1000 × 10 KB entries per the schema caps in `app/schemas/progress.py:10-12`), `quiz_scores`, `topic_status`, `sr_meta`, `projects`, `activity_log`, plus a `version` counter used for optimistic concurrency (H9) and `SELECT ... FOR UPDATE` serialization (`app/crud/progress.py:64-143`). This is a pragmatic, sync-friendly design for a solo product, but:

- Every save rewrites the whole row (write amplification; the row can reach megabytes at the notes cap).
- Nothing is queryable server-side: "how many users completed topic X", cohort comparisons, leaderboards, aggregate quiz stats — all impossible without JSON spelunking.
- Progress references topics by opaque string keys (`topic:<id>`), with no FK integrity; pruned topics silently orphan progress (acknowledged in `seed_curriculum.py:270-274`).

### 2.3 Missing for growth features (all absent from the schema)

| Feature | What's needed | Present today? |
|---|---|---|
| Social/community | posts/comments/reactions, follows, public profiles, moderation flags | Nothing; `user` has no username/handle |
| Payments/subscriptions | `plan`, `subscription`, `entitlement`, `payment_event` (webhook-idempotent), invoice refs | Nothing; no Stripe code anywhere in `backend/` |
| Cohorts/classrooms | `cohort`, `cohort_membership`, assignments, instructor role | Nothing; only global `is_superuser` (`app/models/user.py:19`) |
| Certificates | `certificate` (user, subject/track, issued_at, verification slug, content_version snapshot) | Nothing — though `subject.content_version` (`app/models/curriculum.py:54`) is the right anchor for "which version did this learner complete" |
| Notifications | `notification` + delivery prefs + digest state | Nothing; email is fire-and-forget SMTP (`app/core/email.py`) |
| Analytics/events | append-only `event` table or stream (M23 in `docs/REMAINING_WORK.md`) | Nothing; the only behavioral data is the lossy `activity_log` JSON tally |
| B2B multi-tenancy | `organization`, `org_membership` (role), tenant scoping on progress/quotas, SSO/SCIM | Nothing; single-tenant by construction |

The good news: the auth substrate (verified emails, roles hook via `get_current_active_superuser` in `app/api/deps.py`, per-user AI metering in `ai_usage`) gives clean attachment points. The `ai_usage` table is effectively a proto-metering system that a billing layer can price against.

---

## 3. Scalability & Reliability

### 3.1 What's already right

- Correct concurrency primitives where it matters: `pg_insert ... on_conflict_do_nothing` for progress-row creation, row locks + version checks for merges (`app/crud/progress.py`), atomic single-use token consumption (`app/crud/email_token.py:37-59`), upsert-accumulate AI usage (`app/crud/ai_usage.py`).
- No classic N+1s on the hot read path — `crud/curriculum.py` uses thorough `selectinload` chains for tracks/subjects/graph.
- `pool_pre_ping` on the engine (`app/db/session.py:6`); multi-stage non-root Docker image with healthcheck (`Dockerfile`); migrations-on-boot (`entrypoint.sh`); nightly off-site backup sidecar with restore SOP (`docker-compose.yml:92-122`, `docs/OPERATIONS.md`).
- Backend Sentry (optional, `app/main.py:23-43`), structured JSON logs with request-id correlation.

### 3.2 What breaks at 10k users (weeks-to-months horizon)

1. **Per-IP rate limiting behind the proxy** (§1.4) — everyone shares the nginx IP. Breaks immediately in the compose deployment. Fix: honor forwarded headers keyed off `TRUST_PROXY_HEADERS`.
2. **No background job runner.** `purge_expired` exists on both `email_token` and `oauth_exchange` CRUD but is **never called** (grep: definitions only). Revoked/expired `refresh_token` rows, abandoned guest users (`create_guest` mints a real row per guest visit, up to 20/hour/IP), and soft-deleted users awaiting the C4 hard purge (flagged as un-automated in `docs/REMAINING_WORK.md`) all accumulate forever. Email sends run in-process via `BackgroundTasks` with sync `smtplib` (`app/core/email.py`) — lost on crash, blocking a threadpool thread.
3. **Uncached curriculum reads.** `/api/v1/curriculum/tracks` reassembles the full 29-subject tree from ~6 tables on every request with zero `Cache-Control`/ETag headers and no Redis/CDN layer, for data that changes only on admin edits. This will be the top query load by far. `content_version` is a ready-made cache key.
- (Minor) `list_admin_subjects` runs 2 count queries per subject (`admin.py:47-52`) — harmless at 29 subjects, a pattern to avoid.

### 3.3 What breaks at 100k users

1. **DB connection budget.** Sync SQLAlchemy sessions are held for the whole request (`get_db`, `app/db/session.py:10-15`) — including across the **30-second awaited Groq call** in the async AI endpoints (`ai.py:163-197` holds `db` from quota check to usage record). Default pool is 5+10 overflow per worker × 2 workers. Slow upstream AI + moderate traffic = pool exhaustion. Fixes: release/reacquire the session around the upstream call (or move usage recording to a queue), raise pool size, add pgbouncer, tune `WEB_CONCURRENCY` (L11).
2. **Progress write amplification** (§2.2): full-row JSON rewrites under `FOR UPDATE` become the dominant write load and lock hotspots for active users with big notes.
3. **Auth DB lookup per request** (`deps.py:37`): every API call costs a `user` SELECT. Add a short-TTL cache (Redis) or accept it with read replicas.
4. **Observability gap:** no metrics (no Prometheus/OTel — M24 on the backlog), no slow-query logging, no DB/pool gauges. You cannot see any of the above happening. Sentry traces default to 0.0 sample (`config.py:307`).

### 3.4 What breaks at 1M users

- Single-instance Postgres for both hot user-state and analytics reads; needs read replicas + moving analytics to an event stream/warehouse.
- The quota check does 2 extra DB round-trips per AI call — move counters to Redis with async DB flush.
- No horizontal-scale story for uploads/websockets/scheduled work; adopt a real worker tier (Celery/RQ/arq) and SSE/WebSocket gateway before this point.
- `websockets==16.0` ships in `requirements.txt` (uvicorn extra) but no socket/SSE endpoints exist — live features (streaming AI, presence, notifications) are green-field.

---

## 4. AI Extension Points

**Where it lives:** everything is in `app/api/v1/endpoints/ai.py` + settings (`config.py:249-275`). There is **no service layer** — `call_groq_chat` is a module function inside the endpoint file, and prompts are module-level string constants.

**Multi-provider difficulty: low-to-moderate.** The payload is already OpenAI-compatible chat-completions, model ids are resolved server-side through a whitelist (`resolve_ai_model`), and the response parsing (`_extract_text`) already tolerates multiple shapes. Porting to OpenAI/Anthropic/Bedrock means abstracting: base URL + auth header, model catalog, usage-field extraction, and error taxonomy (`_groq_or_502` currently assumes httpx status semantics). Recommended target: an `app/services/llm.py` with a `Provider` protocol (`complete()`, `stream()`, `usage_of(response)`, `price_of(model)`), a provider registry keyed by config, and the endpoints reduced to prompt assembly + quota + validation. `docs/REMAINING_WORK.md` already lists M22 "BYOK AI (Azure/Bedrock)".

**What exists as abstractions today:**
- *Quotas:* clean and reusable — `_enforce_daily_quota`/`_record_usage` wrap `crud/ai_usage`; but caps are provider/model-blind (a 70B call and an 8B call cost the same "token"). Add per-model cost weights before adding expensive providers.
- *Prompts:* two hardcoded constants; no versioning, templating, or eval harness. Fine now; extract to a prompt module with version tags once quality iteration starts.
- *Streaming:* none — `POST /generate` blocks up to 30 s and returns one JSON blob. SSE streaming is the single highest-impact AI UX improvement (also on the Phase 2 roadmap) and requires the provider abstraction to expose an async iterator; slowapi/quota logic must move to pre-stream.
- *Context:* the tutor gets zero curriculum context — no subject/topic grounding in the prompt (the quiz endpoint at least injects subject/topics from the request). Wiring topic `notes` (already in the DB, `app/models/curriculum.py:114`) into tutor prompts is a cheap RAG-lite win.

---

## 5. Security & Compliance Posture (commercialization lens)

**Strengths (unusually good for this stage):**
- Fail-closed production secrets (`config.py:78-93`); dual signing keys for JWT vs session cookie.
- Refresh rotation with family-revocation breach response; all server-side credentials stored hashed (refresh, email tokens); single-use OAuth exchange codes; open-redirect allow-list (C1).
- No account enumeration on reset/registration paths; email-verification-gated admin promotion (`auth.py:70-84`).
- Rate limits + body-size caps + per-field Pydantic caps (defense in depth vs chunked bodies, `app/schemas/progress.py`, `ai.py:238-246`).
- GDPR primitives: data export (`GET /auth/me/export`) and soft-delete with re-auth for password accounts (`DELETE /auth/me`), `docs/PRIVACY.md`; off-site encrypted-transport backups (C2).
- Supply chain: `pip-audit` + `npm audit` in CI; pinned requirements; non-root containers; nginx security headers (H5).

**Gaps to close before charging money:**
1. **No audit trail.** Admin content edits (`PUT /admin/subjects/{slug}/content`) record no actor, no diff, no timestamped history — only a version integer. Same for auth-sensitive events (password change, role grant). A payments-grade platform needs an append-only `audit_log` (actor, action, entity, before/after, request-id). Effort: small — the request-id middleware already provides correlation.
2. **Hard-delete automation missing.** Soft-deleted users are never purged (`crud/user.py:soft_delete` says "out of band" but no band exists). GDPR erasure SLA needs the job runner from §3.2.
3. **Secret rotation is manual.** The dual-secret `SECRET_KEY` rotation window (M21) is documented in `docs/OPERATIONS.md` but not implemented — today a key rotation logs out everyone.
4. **PII in logs:** `app/core/email.py` logs recipient addresses (and, when email is disabled, full message bodies containing reset links) at info level. Redact before centralized log shipping.
5. **Payments-readiness:** nothing exists — no webhook endpoint, no idempotency-key infrastructure, no entitlement checks. `GET /me/export` and quota tables are the only billing-adjacent primitives. (Deliberate — Stripe is Phase 3 in `docs/REMAINING_WORK.md`.)
6. Minor: OpenAPI is public in prod (L10 open); no 2FA story; guest emails use the `roadmap.local` legacy domain (`crud/user.py:39`) — cosmetic but confusing post-rebrand; `/auth/logout` and `/auth/exchange`/`/auth/upgrade` carry no rate-limit decorator (low risk, but inconsistent with sibling routes).

---

## 6. Top 10 Prioritized Platform Investments

| # | Investment | Why now | Effort |
|---|---|---|---|
| 1 | **Fix proxy-aware client IPs** (honor `TRUST_PROXY_HEADERS` → gunicorn `FORWARDED_ALLOW_IPS`/uvicorn `proxy_headers`; make Redis limiter storage mandatory in prod) | Rate limiting is effectively broken behind nginx today (`entrypoint.sh`, `app/core/limiter.py`); first traffic spike 429s everyone | 0.5–1 day |
| 2 | **Background job tier** (start: APScheduler in-process; grow into arq/Celery + Redis): call the existing `purge_expired` methods, guest-account GC, C4 hard-purge, durable email queue | Unbounded table growth + GDPR erasure SLA + crash-safe email; every later feature (digests, certificates, webhooks) needs it | 3–5 days |
| 3 | **Curriculum read caching**: `Cache-Control`/ETag keyed on `content_version`, Redis object cache, CDN-able responses | Removes the dominant DB load at 10k+ users for near-static data (`crud/curriculum.py`) | 2–3 days |
| 4 | **LLM service layer** (`app/services/llm.py`): provider protocol, registry (Groq/OpenAI/Anthropic/BYOK), SSE streaming, per-model cost-weighted quotas | Unblocks streaming UX (Phase 2), provider failover, and honest unit economics; current code is endpoint-embedded (`ai.py`) | 1–2 weeks |
| 5 | **Event/analytics stream** (M23): append-only `event` table (user, type, entity, props JSONB, ts) + emit from progress/AI/auth paths | The single-blob progress model (§2.2) makes all growth analytics impossible; events are the cheapest escape hatch and the seed of recommendations | ~1 week |
| 6 | **Audit log + content revision history**: `audit_log` table wired through admin + auth-sensitive mutations; store content snapshots per `content_version` bump | Compliance table-stakes for B2B/payments; enables admin rollback (`services/content.py` currently overwrites irreversibly) | ~1 week |
| 7 | **Observability**: Prometheus/OTel metrics (M24) — request latency, DB pool gauges, AI upstream latency/cost, quota rejections; alerting | You cannot see the §3.3 failure modes coming without it; do before any marketing push | 3–5 days |
| 8 | **Billing foundation**: Stripe Checkout + webhook (idempotent `payment_event` table), `plan`/`subscription`/`entitlement` models, plan-tiered AI quotas (swap constants in `_enforce_daily_quota` for per-plan values) | Revenue; the AI quota system is already the natural enforcement point (`ai.py:94-118`) | 2–4 weeks |
| 9 | **Progress model evolution**: per-topic `topic_progress` rows (user_id, topic_id FK, status, quiz stats, sr fields) dual-written alongside the blob, then migrate reads | Fixes write amplification, referential integrity, and unlocks cohort/leaderboard/completion analytics; prerequisite for certificates | 2–3 weeks |
| 10 | **B2B groundwork**: `organization` + `org_membership` (role enum replacing bare `is_superuser`), org-scoped quotas/reporting, then SSO/SCIM later | Multi-million-dollar edtech revenue is overwhelmingly B2B (bootcamps/universities); schema-level tenancy is 10× cheaper to add before features multiply | 3+ weeks (phased) |

**Sequencing note:** items 1–3 are a single "scale-safety" sprint (~1 week) and should precede any launch push; 4–7 are the platform substrate for the Phase 2 roadmap; 8–10 are commercialization and can be demand-driven.

---

## Appendix: file index of key claims

- App/middleware/health: `backend/app/main.py` · Config: `backend/app/core/config.py`
- Auth endpoints: `backend/app/api/v1/endpoints/auth.py` · JWT/bcrypt: `backend/app/core/security.py` · Deps: `backend/app/api/deps.py` · Refresh rotation: `backend/app/crud/refresh_token.py` · OAuth client: `backend/app/core/oauth.py` · Exchange codes: `backend/app/crud/oauth_exchange.py`
- Rate limiting: `backend/app/core/limiter.py` · Proxy gap: `backend/entrypoint.sh` + `docker-compose.yml:55`
- AI: `backend/app/api/v1/endpoints/ai.py` · Quota storage: `backend/app/models/ai_usage.py`, `backend/app/crud/ai_usage.py`
- Progress: `backend/app/models/progress.py`, `backend/app/crud/progress.py`, `backend/app/schemas/progress.py`, `backend/app/api/v1/endpoints/progress.py`
- Curriculum: `backend/app/models/curriculum.py`, `backend/app/crud/curriculum.py`, `backend/app/api/v1/endpoints/curriculum.py`
- Admin/content: `backend/app/api/v1/endpoints/admin.py`, `backend/app/services/content.py`, `backend/app/schemas/admin.py`
- Seeding: `backend/seed_curriculum.py`, `backend/curriculum/spine.py`, `backend/curriculum/content.json`
- Email: `backend/app/core/email.py` · Tokens: `backend/app/models/email_token.py`, `backend/app/crud/email_token.py`
- Infra/CI: `Dockerfile`, `docker-compose.yml`, `nginx.conf`, `.github/workflows/ci.yml`, `backend/tests/conftest.py`
- Roadmap context: `docs/REMAINING_WORK.md`, `docs/OPERATIONS.md`
