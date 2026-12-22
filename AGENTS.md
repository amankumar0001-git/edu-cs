# Working in Lattice

Lattice is a React 19 learning application served by Vite and a FastAPI API backed by PostgreSQL. The root owns the only npm package and lockfile. The API has its own Python dependencies in `backend/`.

## Find the owner

- Read [frontend instructions](src/AGENTS.md) for `src/` and frontend behavior, and [backend instructions](backend/AGENTS.md) for `backend/`. Apply both when changing a shared contract.
- Trace browser routes in `src/routes.tsx`, HTTP and refresh handling in `src/api.ts`, and learning flows in `src/curriculum/`. Start API tracing in `backend/app/api/v1/api.py` and read the corresponding schema, CRUD method and migration.
- Check `vite.config.ts`, `nginx.conf` and `vercel.json` for frontend routing. Check both Dockerfiles, `docker-compose.yml`, `render.yaml` and `.github/workflows/ci.yml` for deployment changes.
- Use the [audit](docs/AUDIT_REPORT.md) for evidence, the [architecture](docs/ARCHITECTURE.md) for contracts, the [plan](docs/IMPLEMENTATION_PLAN.md) for task dependencies, the [cloud workflow](docs/CODEX_WORKFLOW.md) for isolated setup, and the [operations runbook](docs/OPERATIONS.md) for recovery.

## Run commands from the indicated directory

Use a clean checkout or a credential-free copy of the sources and a fresh disposable PostgreSQL database. Vite loads local environment files, and Pydantic locates `backend/.env` relative to its source. Set test configuration in the process before the first Python import. Use the pinned CI runtimes when reproducing CI.

| Operation | Root (frontend) | `backend/` (Python in an active virtual environment) |
| --- | --- | --- |
| Install | `npm ci --include=dev` | `python -m pip install -r requirements-dev.txt` |
| Develop | `npm run dev` (port 3002) | `python run.py` (port 8010, requires a configured development DB) |
| Lint and types | `npm run lint` runs TypeScript with `--noEmit` | `python -m ruff check .` and `python -m mypy app` |
| Test | `npm test` or `npm run test:coverage` | `python -m pytest tests -q --cov=app --cov-report=term-missing --cov-fail-under=80` |
| Production build | `npm run build` creates `dist/` | From **root**, `docker build -f Dockerfile -t lattice-backend:ci .` |
| Frontend image | `docker build -f Dockerfile.frontend -t lattice-frontend:ci .` | Uses the same repository build context |

For a new disposable test DB, confirm the target, then run `python release.py --seed` and `python release.py --check` from `backend/` before pytest. Curriculum and admin tests need seeded subjects. For an existing database, use the [release procedure](docs/OPERATIONS.md). Scope pytest collection to `backend/tests/`. The root contains standalone AI scripts outside the test suite.

## Always

- Establish the starting Git status. Preserve the user's changes. Respect the selected mode. For bootstrap, edit documentation, agent guidance, example environment files and CI only.
- Before implementing a plan task, name its files, dependencies, edge cases and verification commands. Exercise the actual browser/API entry point. Preserve existing data and clients during migrations.
- Read the applicable playbook by path. Use [audit remediation](.codex/skills/audit-remediation/SKILL.md), [test harness](.codex/skills/test-harness/SKILL.md), [student UX review](.codex/skills/student-ux-review/SKILL.md) or [release checker](.codex/skills/release-checker/SKILL.md).
- Cite file/line evidence. Record the command, exit code and first actionable diagnostic for a failure. Mark unavailable checks and proposed features explicitly.
- Derive configuration from source references and the two `.env.example` files. Keep test DBs, mocked AI and runtime secrets isolated from production.

## Ask first

Obtain explicit approval before a destructive database migration or restore, adding a paid service, rewriting a core authentication provider or changing production deployment secrets. Have the operator supply production values directly in the hosting dashboard.

## Never

Never inspect, print, modify or commit real environment files, credential files, private keys or tokens. Never copy an entire local checkout with hidden files into a test workspace. Keep user content and auth material out of logs, screenshots and reports. Never bypass a failed check, disable a test, or use live student data or paid AI calls in tests.
