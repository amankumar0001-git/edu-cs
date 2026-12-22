# Lattice production architecture

## December 2026 update

The browser now uses an in-memory access token and a protected refresh cookie. Guests start locally with a public curriculum snapshot. Private sync runs under account-scoped storage, and the service worker only precaches public build artifacts. For current contracts see [authentication](../AUTHENTICATION_ARCHITECTURE.md), [data flow](../PRIVACY_DATA_FLOW.md) and [implementation details](../SECURITY_IMPROVEMENTS.md). These supersede earlier session, caching and tutor descriptions below.

## Baseline system

The root npm package builds a React 19/Vite application. The independent Python service exposes FastAPI routes and uses synchronous SQLAlchemy sessions with PostgreSQL. Alembic owns the deployed schema. The repository describes two hosting paths. Dashboard configuration and the live topology require operator verification.

| Layer | Current behavior | Source |
| --- | --- | --- |
| Browser | React Router lazy-loads learning routes. Auth and app-data contexts drive session and learner state. The root installs an error boundary, optional Sentry reporting and a service worker. | `src/routes.tsx:15`, `src/context/AppDataContext.tsx`, `src/main.tsx:24` |
| Edge | Vite proxies the development API. Compose serves built assets and proxies the API through nginx. Vercel rewrites API traffic to one fixed Render hostname, including from preview builds using that rewrite. | `vite.config.ts:97`, `nginx.conf:20`, `vercel.json:2`, `Dockerfile.frontend:16` |
| Release | One PostgreSQL transaction serializes upgrades with an advisory lock. Only an explicit first install loads curriculum. Compose waits for this job. Render requires a separate release on the same revision before deployment. | `backend/release.py:28`, `backend/entrypoint.sh:5`, `docker-compose.yml:35`, `render.yaml:13`, [Operations](OPERATIONS.md) |
| API | A read-only check verifies the expected revision and curriculum before Gunicorn starts Uvicorn workers. FastAPI exposes auth, curriculum, progress, AI, admin and search under the version prefix. Liveness is `/health`. Readiness at `/readyz` queries PostgreSQL and reports the configured limiter store. PyJWT verifies the original HS256 access and exchange format. Refresh tokens remain opaque. | `backend/entrypoint.sh:13`, `backend/app/api/v1/api.py:5`, `backend/app/main.py`, `backend/app/core/security.py:23` |
| State | PostgreSQL stores identity, curriculum, progress and daily AI usage. Public curriculum handlers consult a version, emit ETags and Cache-Control and honor conditional requests. Redis is supported by SlowAPI. Compose supplies Redis, while the Render blueprint explicitly selects one worker and the memory exception. | `backend/app/api/v1/endpoints/curriculum.py:15`, `backend/app/crud/curriculum.py:92`, `backend/app/core/limiter.py:69`, `render.yaml:19` |
| Tutor | The authenticated API sends bounded requests via HTTPX to a Groq-compatible endpoint. It awaits JSON before returning a response. Quiz generation validates model output and can make a second attempt. Daily usage accumulates in PostgreSQL after the provider responds. | `backend/app/api/v1/endpoints/ai.py:74`, `:94`, `:163`, `:275`, `backend/app/crud/ai_usage.py:26` |
| Telemetry and recovery | nginx supplies a request ID and logs status, upstream status and duration. The API logs route templates and filters server-side Sentry events. Raw worker access logging is disabled. Free-form nginx request errors are suppressed at server scope because they can include query strings. The browser initializes Sentry separately. Compose includes opt-in backups. Live telemetry and recovery still require deployment evidence. | `nginx.conf:3`, `backend/app/middleware/request_id.py:23`, `backend/app/core/logging.py:28`, `src/lib/errorReporting.ts:25`, `scripts/backup.sh:42`, [Operations](OPERATIONS.md) |
| Delivery | Root npm scripts run TypeScript, Vitest and Vite. Python has separate requirements, Ruff, mypy and pytest. The two production container builds use the repository root as context. | `package.json:6`, `backend/pyproject.toml`, `Dockerfile:13`, `Dockerfile.frontend:6`, `.github/workflows/ci.yml` |

## Target deployment

1. Serve each environment's frontend and API under a common HTTPS origin, with an explicit staging-to-staging rewrite. Keep preview builds isolated from production writes. Promote one tested revision, keep prior images available for rollback, and give staging separate DB, limiter, OAuth, mail, telemetry and AI budgets.
2. Run stateless API replicas behind a trusted edge. Keep the existing liveness/readiness paths, add `/api/health` for same-origin probes and gate traffic on bounded readiness checks for required services. Apply migrations once per release. Verify seed content before sending traffic.
3. Use PostgreSQL for durable writes, access control, usage accounting and published curriculum versions. Use Redis for cross-worker sliding windows and version-keyed public graph data. Keep private learner responses out of shared caches. Invalidate graph and affected detail keys after the content transaction commits. Recheck `If-None-Match` and serve the last cached public graph during brief network loss.
4. Correlate browser errors, API traces and request IDs with an immutable release ID. Upload private source maps in trusted CI, sample traces per environment and scrub URL queries, student input, email, cookies and auth headers. Count success, 5xx, non-AI p95, time to first tutor event, charged tokens and signup-to-first-node. Only activate a new paid integration with approval.
5. Keep encrypted off-site backups, record dump and compression success separately and restore a selected snapshot into an isolated database. Compare schema revision, row counts, relationships and a synthetic learner journey. Record elapsed recovery time and last recoverable write. Follow the [operations runbook](OPERATIONS.md) and the [launch plan](IMPLEMENTATION_PLAN.md).

## Data model and indexes

| Relationship | Current keys and access patterns | Target decisions |
| --- | --- | --- |
| User → sessions and one-time codes | Unique user email and (OAuth provider, subject). Refresh-token hashes are unique and families indexed. Email tokens and OAuth exchanges are time-limited. See `backend/app/models/user.py:10`, `refresh_token.py:17`, `email_token.py:21` and `oauth_exchange.py:14` in the same models directory. | Serialize refresh consumption and creation of its successor in one transaction. Test retries and two simultaneous sessions. Use expiry indexes for maintenance if measured plans justify them. |
| User → progress | Unique `user_progress.user_id`. A versioned JSON document holds profile, notes, quiz scores, topic status, review schedule, projects and activity. Full save and merge lock the row and compare an optional version. See `backend/app/models/progress.py:9` and `backend/app/crud/progress.py:64`. | Preserve existing rows and version conflicts. Add normalized checkpoint attempts, due reviews and write idempotency for multi-device sync. Target unique (user, operation ID), and (user, due time) for scheduled review lookup. Migrate additively and backfill before switching readers. |
| Track → subject → chapter → topic → subtopic | Foreign keys identify parents and position determines presentation. Resources attach to a subject or topic. Subject prerequisite edges are directed and unique by (subject, prerequisite). Track and subject slugs are unique. See `backend/app/models/curriculum.py:21`, `:89`, `:145`, `:165` and migration `004_curriculum.py`. | Preserve IDs used by student progress. Evaluate (track_id, position) for filtered listings and (parent_id, position) for heavily used content lists. Use representative PostgreSQL query plans, timings and index sizes before adding each index. Reject cycles before publishing graph changes. |
| Subject → search | Migration `012_subject_fts_gin_index.py:78` builds the GIN index over a weighted vector and maintains it by trigger. Queries use parameters in `backend/app/api/v1/endpoints/search.py:55`. | Exercise search on a database migrated to head. Verify index use on representative data. Metadata-only schema creation cannot reproduce the trigger and vector. |
| User → daily AI usage | Composite primary key (user_id, UTC day), cumulative request count, input and output tokens. Conflict updates add actual usage. See `backend/app/models/ai_usage.py:15` and `backend/app/crud/ai_usage.py:38`. | Keep the existing primary key. Add durable per-request reservations with a unique request ID and bounded expiry. Atomically authorize against the daily balance, settle once, and reconcile incomplete attempts. |
| Public proof of work | Progress and export are owner-scoped. `backend/app/api/v1/endpoints/progress.py:50` and `auth.py:458` implement private access. | Add explicit opt-in publication and revocation. Store a unique public slug with the approved milestone snapshot. Exclude notes, account identifiers, study history and raw AI conversations from the public response. |

## API contract

Current clients send bearer access tokens and exchange refresh tokens in JSON. The SPA stores both in localStorage. The OAuth session cookie protects the redirect handshake. Active-user dependencies guard student reads and writes, and the admin router requires a superuser. Current errors use FastAPI's `detail` field, which varies by error type. The schema, when enabled, lives under the configured v1 prefix. See `src/api.ts:85`, `backend/app/api/deps.py:22`, `backend/app/api/v1/endpoints/admin.py:23` and `backend/app/main.py:65`.

Target request order is trusted edge and body-byte limit → request ID → per-IP limit → request schema → active identity and per-user limit → owner or role check → transactional operation → response schema. Public reads have explicit limits and cache rules. Use allowlisted origins and constrained inputs, including nested collections and chunked bodies. Generate request IDs when incoming IDs exceed the permitted format. Coarse limits must apply before expensive work.

Stage a browser session migration with short-lived in-memory access tokens, rotated HttpOnly, Secure refresh cookies and explicit SameSite, Origin and CSRF handling. Keep a compatible migration path for v1 clients and coordinate the SPA rollout. A breaking contract gets a versioned endpoint and a documented sunset. Follow the existing [versioning policy](API_VERSIONING.md).

For v1, preserve the existing `detail` field and documented types. Add an `error` object containing a stable machine code, user-safe message and request ID. Return structured field paths for 422, 401 for absent or expired identity, 403 for denied roles, 409 for stale state, 429 with Retry-After for a limit and 502/503 for upstream failure. Never return SQL, provider bodies, student prompts or credentials. Keep browser-visible errors and request IDs accessible to assistive technology.

## Tutor pipeline

1. Authenticate, enforce IP and student sliding windows, validate a curriculum node and check access to its published version. Accept a bounded learner message and hint stage. Resolve any subject or topic excerpt on the server. Today the generate request accepts a free-text prompt and model hint at `backend/app/api/v1/endpoints/ai.py:48`.
2. Frame curriculum excerpts and student text as untrusted data. Keep system instructions separate. Choose a server-allowlisted model, a context-token budget and a maximum output. Return a guiding question or a graduated hint first and use the checkpoint to decide when to supply the worked explanation.
3. Before every provider attempt, reserve one request and enough input/output tokens against the UTC day. Treat missing or delayed provider usage conservatively. Check the same limits for a quiz retry. Reconcile actual usage, cancellation and provider errors without charging an attempt twice.
4. Add a versioned or negotiated streaming response while preserving existing JSON clients. Stream typed hint, completion and error events with a request ID. Bound first-event and total duration, cancel upstream work on disconnect, and show a curriculum-authored hint during an outage. Test through the deployed proxy for event buffering.
5. Emit model, elapsed time and token totals using pseudonymous identifiers. Test quota exhaustion, schema violations, prompt-injection attempts, timeouts, disconnects, concurrency and missing usage with a synthetic provider. Keep provider calls disabled in CI.

## Environment matrix

Only variable names appear here. The examples contain local placeholders. “Required” describes the named deployment or enabled feature. The source of API settings is `backend/app/core/config.py:40`. Entrypoint controls are consumed in `backend/entrypoint.sh` and `backend/run.py`.

| Workspace | Variable names | Requirement and purpose |
| --- | --- | --- |
| Frontend build | `VITE_API_BASE_URL` | Optional when the same-origin v1 path is reachable. Overrides the active API base. |
| Frontend build | `VITE_PUBLIC_SITE_URL`, `VITE_BUILD_ID` | Optional canonical-site and service-worker cache version inputs. The frontend Dockerfile currently forwards only the site URL explicitly. |
| Frontend build | `VITE_SENTRY_DSN`, `VITE_SENTRY_ENVIRONMENT`, `VITE_SENTRY_TRACES_SAMPLE_RATE` | DSN required to enable browser error reporting. Other fields label and sample events. Vite-prefixed settings are public. |
| Frontend dev | `DISABLE_HMR` | Optional dev-server HMR switch. |
| Frontend helper | `VITE_BACKEND_URL`, `VITE_API_URL` | Optional legacy aliases in `src/config/api.ts:5`. The active client in `src/api.ts:68` consumes the primary variable. |
| API | `ENVIRONMENT`, `SECRET_KEY`, `SESSION_SECRET_KEY` | Set environment explicitly in deployment. Both stable signing keys are required in non-development environments. Keep them in the secret store. |
| API | `DATABASE_URL`, or `POSTGRES_SERVER`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Supply the environment's database configuration. URL has precedence when usable. Use a dedicated disposable target for tests. |
| API | `API_V1_STR`, `OPENAPI_ENABLED`, `PROJECT_NAME` | Optional route prefix, production schema visibility and API display name. |
| API | `SERVER_NAME`, `SERVER_HOST`, `SERVER_PORT` | Settings declarations. Process bind controls are listed below. |
| API | `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_MINUTES`, `EXCHANGE_TOKEN_EXPIRE_SECONDS` | Optional lifetime overrides for bearer, refresh and one-time OAuth handoff. |
| API and edge | `FRONTEND_URL`, `ALLOWED_FRONTEND_ORIGINS`, `BACKEND_CORS_ORIGINS`, `BACKEND_CORS_ALLOW_REGEX` | Set the canonical frontend and exact approved origins per environment. Redirect and CORS allowlists have separate purposes. Constrain the preview-host regex. |
| API and edge | `TRUST_PROXY_HEADERS`, `FORWARDED_ALLOW_IPS` | Optional. Trust forwarded identity only from the configured edge with direct backend access constrained. |
| API | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `ADMIN_EMAILS` | OAuth credentials and registered redirect required for Google login. Verified-email admin allowlist is optional and privileged. |
| API | `REDIS_URL`, `RATE_LIMIT_ENABLED`, `RATE_LIMIT_ALLOW_INMEMORY` | Shared store required for production-scale rate limiting. An explicit single-process exception exists. `REDIS_HOST`, `REDIS_PORT`, `REDIS_DB` are declared, but the limiter consumes the URL. |
| API | `RATE_LIMIT_AUTH`, `RATE_LIMIT_GUEST`, `RATE_LIMIT_AI`, `RATE_LIMIT_QUIZ`, `RATE_LIMIT_EMAIL`, `RATE_LIMIT_SEARCH` | Optional per-route limit strings. |
| API | `GROQ_API_KEY`, `GROQ_API_URL`, `GROQ_MODEL`, `GROQ_QUIZ_MODEL`, `GROQ_ALLOWED_MODELS` | Server key required for live AI. Endpoint and model selection have defaults. |
| API | `GROQ_MAX_TOKENS`, `GROQ_QUIZ_MAX_TOKENS`, `GROQ_TIMEOUT`, `AI_PROMPT_MAX_CHARS`, `AI_QUIZ_MAX_QUESTIONS` | Optional response, timeout and input bounds. |
| API | `AI_QUOTA_ENABLED`, `AI_DAILY_REQ_CAP`, `AI_DAILY_TOKEN_CAP` | Configure production request and token budgets for the tutor and quiz. |
| API | `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USERNAME`, `EMAIL_PASSWORD`, `EMAIL_FROM`, `EMAIL_FROM_NAME`, `EMAIL_USE_TLS`, `EMAIL_TIMEOUT` | Configure a verified sender and transport security. Without a relay, delivery fails with a redacted event. Public recovery responses stay generic. |
| API | `PASSWORD_RESET_TOKEN_TTL_MINUTES`, `EMAIL_VERIFY_TOKEN_TTL_MINUTES` | Optional one-time email token lifetimes. |
| API | `CURRICULUM_CACHE_MAX_AGE`, `SCHEDULER_ENABLED`, `MAINTENANCE_INTERVAL_MINUTES`, `GUEST_RETENTION_DAYS`, `DELETED_USER_GRACE_DAYS` | Optional public cache lifetime, periodic cleanup and retention windows. |
| API | `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `SENTRY_TRACES_SAMPLE_RATE` | DSN required to enable server error reporting. Environment and sampling are optional. |
| API process | `UVICORN_RELOAD`, `PORT`, `WEB_CONCURRENCY` | Optional local reload, container bind port and worker count. |
| Release job | `SEED_ON_START` | Defaults to false. Only the explicit container `release` command without other flags reads it. Set true for initial installation only. |
| Backup and restore jobs | `RCLONE_REMOTE`, `BACKUP_INTERVAL_SECONDS`, `REMOTE_RETENTION_DAYS`, `BACKUP_DIR`, `LOCAL_RETENTION`, `RESTORE_DB` | Off-site target required for off-site backups. The remainder controls job frequency, retention, local staging or explicit isolated restore target. Database parts are shared with the backup service. |

For local examples see [frontend and Compose configuration](../.env.example) and [API configuration](../backend/.env.example). For changes and acceptance evidence see the [audit](AUDIT_REPORT.md), [implementation plan](IMPLEMENTATION_PLAN.md) and [Cloud workflow](CODEX_WORKFLOW.md).
