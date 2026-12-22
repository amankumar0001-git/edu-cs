# Lattice

For local preview, sign-in, optional services and production checks, start with the [environment guide](ENVIRONMENT_SETUP.md). See the [security review](SECURITY_REVIEW.md), [data flow](PRIVACY_DATA_FLOW.md) and [test results](TEST_RESULTS.md) for the December update.

**Structure your mastery.**

Lattice is a prerequisite-ordered path through Computer Science, AI/ML, and Robotics. Subjects are arranged
in a dependency graph that shows what to study next. You can preview a subject while you work through its prerequisites.

- **4 tracks, 29 subjects** — Foundations → Core CS → AI/ML → Robotics, modeled on MIT / Stanford / CMU /
  Berkeley / OSSU curricula.
- **Prerequisite guidance** helps you see which skills will make a lesson easier.
- **Visual dependency graph** — an interactive DAG of what unlocks what.
- **Topic-status lifecycle** — not-started → learning → revised → mastered, plus weak-area flags; synced across devices.
- **Study planner** — a weekly plan generated from your goal, available hours, and level (steady vs exam mode).
- **Adaptive revision** — spaced-repetition sessions that surface weak and due topics first.
- **Practice and quizzes** run locally. Signed-in students can use the optional online tutor when configured.
- **Project tracker** — turn each subject's project ideas into a tracked portfolio (idea → building → shipped).
- **PWA** — installable, works offline for content you've already viewed.
- **Light & dark themes.**

## Tech stack

- **Frontend:** React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + react-router-dom v7.
- **Backend:** FastAPI (Python) + SQLAlchemy + Alembic, PostgreSQL.
- **Auth:** JWT (rotating refresh tokens) + Google OAuth + guest mode.

## Local development

Ports: **backend 8010**, **Postgres 5434** (Docker maps host 5434 → container 5432), **frontend 3002**.

Create a private `.env` in the project root using [the example](.env.example) as a guide.
Set `POSTGRES_PASSWORD` before running Compose. For an existing database, use its current
password. Changing the file alone does not change the database login.
See [local configuration](ENVIRONMENT_SETUP.md#private-configuration) for precedence and key handling.

```bash
# 1. Database (from repo root) — starts postgres:16-alpine (container edu-cs-db)
docker compose up -d db

# 2. Backend  (from ./backend)
python -m venv .venv && . .venv/Scripts/activate    # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt
python release.py --seed        # fresh database only. Use python release.py on upgrades.
python release.py --check       # verify the schema and curriculum before serving
python run.py                   # serves the API on http://127.0.0.1:8010

# 3. Frontend  (from repo root)
npm ci --include=dev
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
SEED_ON_START=true docker compose up --build         # first installation only
docker compose up --build                            # subsequent releases
```

Backups, restore drills, and the full environment checklist live in [`docs/OPERATIONS.md`](docs/OPERATIONS.md).
CI runs on pull requests and pushes to `main` and `develop`. It uses Node 24.14.0 and
Python 3.11.14 for static checks, tests, coverage, dependency audits and builds.
It also checks Git history, the release tree and container log privacy.

## Split deployment (frontend on Vercel, backend on its own host)

The SPA calls the API at a **relative** `/api/v1` path. That works in dev (the Vite dev server proxies
`/api` → `:8010`) and in the Docker stack (nginx proxies `/api`), but a static host like Vercel has **no
proxy**: without extra config every API call from the deployed site 404s inside the CDN and never reaches
your backend. Pick one of the two options below — don't mix them.

**Option A — proxy `/api` on Vercel (same-origin, no CORS needed).** Commit a `vercel.json` next to
`package.json` pointing at your public backend host:

```json
{
  "rewrites": [
    { "source": "/api/(.*)", "destination": "https://YOUR-BACKEND-HOST/api/$1" }
  ]
}
```

The browser keeps talking to your Vercel origin, so no CORS configuration is required. (Other Vercel
project settings: framework preset Vite, build `npm run build`, output `dist`.)

**Option B — call the backend origin directly.** Set a build-time env var on the frontend host
(`VITE_API_BASE_URL=https://YOUR-BACKEND-HOST/api/v1` — full base *including* `/api/v1`), and allow the
frontend origin on the backend:

```bash
BACKEND_CORS_ORIGINS=https://your-app.vercel.app   # browser CORS
FRONTEND_URL=https://your-app.vercel.app           # OAuth redirects + links
ALLOWED_FRONTEND_ORIGINS=https://your-app.vercel.app  # OAuth handoff allow-list
```

Either way the backend must be **publicly reachable over HTTPS** (a `localhost` or LAN address will not
work — the browser, not the build machine, calls it). If you use Google sign-in, also register the
resulting public callback URL (`…/api/v1/auth/google/callback`) as `GOOGLE_REDIRECT_URI` and in the
Google Cloud console.

## Project direction

See [`docs/FEATURE_BACKLOG.md`](docs/FEATURE_BACKLOG.md) for the prioritized roadmap of upcoming features, and
[`docs/ADVANCED_APP_ROADMAP.md`](docs/ADVANCED_APP_ROADMAP.md) for the longer-term product vision.
