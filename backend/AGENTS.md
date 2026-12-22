# Working on the FastAPI service

Read the [root instructions](../AGENTS.md), [architecture](../docs/ARCHITECTURE.md) and [plan](../docs/IMPLEMENTATION_PLAN.md). Applications under `src/` consume this service. Coordinate changes to routes, field aliases, conflict responses, auth or caching with that workspace.

## Ownership

- Mount routes through `app/api/v1/api.py`. Use Pydantic request/response models in `app/schemas/` and explicit bounds for text, numeric ranges, collection size and nested fields. Give public and authenticated routes deliberate abuse limits.
- Require `get_current_user` for learner resources. Scope queries using the resolved user ID. Enforce `get_current_active_superuser` on admin operations. Verify anonymous, inactive, wrong-role and cross-user denials.
- Put SQLAlchemy persistence in `app/crud/` and shared content operations in `app/services/`. Preserve foreign keys, natural keys and content identifiers during edits and seeds. Add Alembic revisions for persistent changes, including indexes, triggers and constraints.
- Use one transaction for coupled state transitions. Lock or use conditional updates for concurrent writes, reconcile retries and roll back on error. Preserve version and conflict behavior in progress writes.
- Preserve v1 response types, Pydantic camel-case aliases where defined, existing status codes and `detail` while introducing additive error fields. Keep `/health` process-only and `/readyz` bounded. Log the request ID and safe event metadata. Keep prompts, provider payloads, emails, OAuth codes and auth material out of logs.
- Use server-owned model and curriculum context, timeouts and token budgets for tutor requests. Test the current provider seam at `app.api.v1.endpoints.ai.call_groq_chat` using synthetic responses. Keep normal tests independent of provider credentials.
- Verify changes to browser-visible errors, tutoring and progress with the frontend at 360px and 1280px, including pending and failure states.

## Local verification

Use a credential-free checkout and an active virtual environment. Set the test process environment before importing `app`. Pydantic resolves a local environment file relative to its source. Pytest's schema fixture creates tables on the configured PostgreSQL database. Use a fresh, explicitly selected **disposable PostgreSQL database** and a restricted test role.

| Operation | Command from `backend/` |
| --- | --- |
| Install server and test tools | `python -m pip install -r requirements-dev.txt` |
| Start local API against the configured development DB | `python run.py` |
| Check source and types | `python -m ruff check .` and `python -m mypy app` |
| Migrate and install the curriculum on a fresh disposable DB | `python release.py --seed` and `python -m alembic current` |
| Verify the schema and subjects before the full suite | `python release.py --check` against the same disposable DB |
| Test API and critical paths | `python -m pytest tests -q --cov=app --cov-report=term-missing --cov-fail-under=80` |
| Focus on tutor and auth changes | `python -m pytest tests/test_ai_endpoint.py tests/test_auth.py tests/test_account.py -q` |

Build the deployment image from the repository root with `docker build -f Dockerfile -t lattice-backend:ci .` in the clean checkout. Run `python release.py` once per upgrade. API containers check the release read-only before starting workers. Use an isolated test database for container startup as well. Preserve evidence for unavailable services or failures in the scoped task report.
