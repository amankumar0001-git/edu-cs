# Verification log

Local verification on 14–16 December 2026 used allowlisted source copies, synthetic learners, isolated browser profiles, empty provider settings and disposable PostgreSQL databases. Real student records, production credentials, outbound email and paid online inference were excluded.

**Final regression results** were 164 frontend tests in 30 files and 161 backend tests, all passing. The frontend measured 75.80% statement coverage, 66.10% branch coverage, 68.78% function coverage and 78.31% line coverage. Backend statement coverage was 91.29%. The two browser widths and the shared-device transfer passed. Release still depends on [operator checks](PRODUCTION_CHECKLIST.md).

| Command or check | Outcome | Evidence and scope |
| --- | --- | --- |
| `python -m ruff check .` | Exit 0 | Backend lint passed. |
| `python -m mypy app` | Exit 0 | 49 source files. An earlier run exited 1 on the SQLAlchemy returning-insert type in `crud/ai_usage.py:44`. Corrected and rerun. |
| `python -m pip check` | Exit 0 | No broken requirements. |
| `python -m alembic heads`, `python release.py --seed`, `python release.py --check`, `python -m alembic current`, `python -m alembic upgrade head`, `python seed_curriculum.py` | Exit 0 | New isolated database, readiness, repeated upgrade and seed. No existing database migration or restore. |
| `python export_catalog.py` | Exit 0 | 4 tracks, 29 subjects and 817 topics counted from the public snapshot. |
| `npm audit --audit-level=moderate` | Exit 0 | npm reported zero known vulnerabilities in the root dependency tree. |
| `npm run build` | Exit 0 on both builds | The final deferred catalog chunk was 941.76 KB gzipped. Vite warned about large chunks. |
| `npm run lint` | Initial exit 2 | The filtered Sentry event lacked the required type field. Added the event discriminator to the allowlist. |
| `npm run lint` | Final exit 0 | TypeScript passed on the corrected application. |
| `python -m pip_audit -r requirements.txt` | Initial exit 1 | The temporary resolver failed to upgrade pip in a Windows virtual environment. |
| `python -m pip_audit --no-deps --disable-pip -r requirements.txt` | Exit 0 | No known vulnerabilities reported for the exact pins in the production requirements file. This checks listed versions directly. It does not resolve additional transitive dependencies. |
| `python -m pytest tests -q --cov=app --cov-report=term-missing --cov-fail-under=80 --tb=short` | Initial exit 1 | 160 passed and one failed. After the API returned 413, the test harness rolled back its outer transaction. The next request got a 401. Switched to SQLAlchemy's per-transaction savepoints and added explicit rollback for stale writes. The original rejection and data-preservation assertions remain. |
| `npm run test:coverage -- --maxWorkers=1` | Initial exit 1 | 146 passed. Two welcome-card expectations still used the previous copy. The route and graph worker processes timed out while starting. Updated the copy tests to check the first step, review guidance, subject and action. |
| `python e2e/student_journey.py` on built assets with a seeded loopback API | Exit 0 for both widths | Headless Chrome at 360 and 1280 px. Started at home, opened practice, advanced a lesson, reloaded offline, cleared guest work, checked both unavailable Google actions, registered by email, refreshed, used curriculum, recovered from unavailable AI, synchronized after reconnecting, signed out and back in, checked lesson progress and inspected cache URLs for API entries. |
| `git diff --check` | Exit 0 | Corrected carriage returns on three edited files. Earlier staged changes are preserved. |

## Interpreting the checks

An extra archive check initially exited 1 because Docker Desktop was unavailable. The native PostgreSQL 18 retry started a new, loopback-only test cluster and created a synthetic table with one row. `bash scripts/backup.sh` exited 0, exactly one gzip archive was published, and decompression found the expected table definition and data section. The cluster stopped normally. No remote upload, restore or data deletion was attempted.

The thread-pool retry of Vitest exited 1 after a quiz timeout and a local-practice worker startup timeout. A subsequent single-worker run exited 1 without producing a complete report. On 16 December the isolated `npm run test:coverage -- --maxWorkers=1 --testTimeout=60000 --hookTimeout=60000` run exited 0. The retry included every test file, the complete catalog assertions, keyboard and modal behavior, lesson navigation, quiz retry and scoring, shared storage, authentication lifecycle and progress conflict tests. No coverage threshold was lowered.

The final browser run also covered a fresh shared-device guest profile. It asserted temporary storage on reload, disabled submission and no progress writes before consent. After consent it required a successful API save, the next lesson in the new account and session hint removal on logout. One attempt timed out waiting for the dashboard after signup during concurrent builds. The full retry passed at both widths with no change to the app's request timeout. No single cause was established. The unconfigured AI endpoint returned the expected 503 and the UI allowed local practice, retry and clearing the question.

Both `docker build -f Dockerfile -t lattice-backend:ci .` and `docker build -f Dockerfile.frontend -t lattice-frontend:ci .` passed on the isolated copy. The first `python scripts/check_log_privacy.py` exited 1 with “Docker CLI unavailable or timed out”. The probe now enforces a total readiness deadline and retries slow CLI launches without changing the service's timeouts or assertions.

The repeated `python scripts/check_log_privacy.py` passed (exit 0) using the new images and a private Docker network. This included startup, request correlation, redaction of synthetic markers, disabled SMTP delivery and error behavior after stopping the upstream API.

The corrected backend suite passed **161 tests with 91.29% statement coverage** (exit 0) against a second fresh seeded database. The two remaining warnings concern the HTTP test client and Authlib's HTTP client integration. The access-control and size-limit tests exercise both the rejected request and subsequent reads. Ruff and mypy also passed after the transaction changes.

The corrected TypeScript check passed (exit 0). The Docker Compose model parsed with `docker compose config --quiet`. Both shell scripts passed `bash -n`. Vercel JSON parsed and `actionlint .github/workflows/ci.yml` passed after restoring the local checker from its cached package. The initial executable was unavailable. A redacted `gitleaks dir` scan of the credential-free application snapshot reported no detections. This is not a history scan or an assessment of the operator's private files.

The earlier phase's test counts and image builds predate these changes. During this work a first browser setup stopped at PostgreSQL recovery timeout (exit 1). A new disposable cluster started. The temporary Python environment then lost its runtime alias (exit 103). The test runner was pointed to the installed 3.11.14 interpreter. These setup failures did not exercise a browser journey.

Live Google consent, real provider quality and spending, SMTP delivery, hosted edge behavior, production secrets, backup restoration, accessibility with assistive technology and regulatory review require separate acceptance. No rollout was attempted. Use the [browser instructions](e2e/README.md), [production checklist](PRODUCTION_CHECKLIST.md) and [issue register](SECURITY_REVIEW.md).
