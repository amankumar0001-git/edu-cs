# Lattice

**Structure your mastery.**

Lattice is a prerequisite-ordered path through Computer Science, AI/ML, and Robotics. Subjects are arranged
in a dependency graph — a *lattice* — where advanced topics stay locked until you've mastered what they build
on. You always know exactly what to study next, and why it matters.

- **4 tracks, 29 subjects** — Foundations → Core CS → AI/ML → Robotics, modeled on MIT / Stanford / CMU /
  Berkeley / OSSU curricula.
- **Prerequisite gating** — a subject unlocks only once every prerequisite is complete.
- **Visual dependency graph** — an interactive DAG of what unlocks what.
- **Topic-status lifecycle** — not-started → learning → revised → mastered, plus weak-area flags; synced across devices.
- **Study planner** — a weekly plan generated from your goal, available hours, and level (steady vs exam mode).
- **Adaptive revision** — spaced-repetition sessions that surface weak and due topics first.
- **AI tutor + quiz mode** on every subject (explain, quiz, summarize, compare).
- **Project tracker** — turn each subject's project ideas into a tracked portfolio (idea → building → shipped).
- **PWA** — installable, works offline for content you've already viewed.
- **Light & dark themes.**

## Tech stack

- **Frontend:** React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + react-router-dom v7.
- **Backend:** FastAPI (Python) + SQLAlchemy + Alembic, PostgreSQL.
- **Auth:** JWT (rotating refresh tokens) + Google OAuth + guest mode.

## Local development

Ports: **backend 8010**, **Postgres 5434** (Docker maps host 5434 → container 5432), **frontend 3002**.

```bash
# 1. Database (from repo root) — starts postgres:16-alpine (container edu-cs-db)
docker compose up -d db

# 2. Backend  (from ./backend)
python -m venv .venv && . .venv/Scripts/activate    # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env            # then fill in secrets (see below)
alembic upgrade head            # create + migrate the schema (Alembic is the source of truth)
python seed_curriculum.py       # load the curriculum (spine + content.json) — idempotent
python run.py                   # serves the API on http://127.0.0.1:8010

# 3. Frontend  (from repo root)
npm install
npm run dev                     # http://localhost:3002 (proxies /api → 8010)
```

Key backend env vars (see `backend/.env.example`): `SECRET_KEY`, `SESSION_SECRET_KEY` (required in production —
the backend refuses to boot without them), `POSTGRES_*`, `FRONTEND_URL`, `BACKEND_CORS_ORIGINS`,
`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REDIRECT_URI` (optional, Google sign-in),
`GROQ_API_KEY` (optional, AI tutor + quiz — the app degrades gracefully without it), and `REDIS_URL`
(optional, shared rate-limit store; in-memory otherwise). Frontend: `VITE_PUBLIC_SITE_URL` (build-time public
origin for OG/canonical/sitemap tags).

## Scripts

- `npm run dev` — Vite dev server (port 3002).
- `npm run build` — production build (`VITE_PUBLIC_SITE_URL` sets the public origin in OG/sitemap tags).
- `npm run preview` — preview the production build.
- `npm run lint` — TypeScript typecheck (`tsc --noEmit`).
- `npm run test` — frontend unit tests (Vitest).
- Backend: `pytest` (from `./backend`, needs the Postgres above), `ruff check app tests`, `mypy app`.

## Production (Docker)

The full stack — Postgres, Redis, the FastAPI backend (gunicorn + uvicorn workers, non-root, healthchecked,
migrate-on-start), and the nginx-served SPA — comes up from one compose file:

```bash
export ENVIRONMENT=production
export SECRET_KEY=...  SESSION_SECRET_KEY=...       # required in prod (fail-closed)
export VITE_PUBLIC_SITE_URL=https://your-domain     # OG / canonical / sitemap
export GROQ_API_KEY=...                              # optional (AI features)
docker compose up --build                            # frontend :3002, backend :8010, db :5434
```

Backups, restore drills, and the full environment checklist live in [`docs/OPERATIONS.md`](docs/OPERATIONS.md).
CI (`.github/workflows/ci.yml`) runs ruff + mypy + pytest (against a Postgres service) and the frontend
typecheck + build + Vitest on every push.

## Project direction

See [`docs/FEATURE_BACKLOG.md`](docs/FEATURE_BACKLOG.md) for the prioritized roadmap of upcoming features, and
[`docs/ADVANCED_APP_ROADMAP.md`](docs/ADVANCED_APP_ROADMAP.md) for the longer-term product vision.
