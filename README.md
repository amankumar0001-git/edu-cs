# Lattice

**Structure your mastery.**

Lattice is a prerequisite-ordered path through Computer Science, AI/ML, and Robotics. Subjects are arranged
in a dependency graph — a *lattice* — where advanced topics stay locked until you've mastered what they build
on. You always know exactly what to study next, and why it matters.

- **4 tracks, 29 subjects** — Foundations → Core CS → AI/ML → Robotics, modeled on MIT / Stanford / CMU /
  Berkeley / OSSU curricula.
- **Prerequisite gating** — a subject unlocks only once every prerequisite is complete.
- **Topic-level progress** — tracked, and synced across devices for signed-in users.
- **AI tutor** on every subject (explain, quiz, summarize, compare).
- **PWA** — installable, works offline for content you've already viewed.
- **Light & dark themes.**

## Tech stack

- **Frontend:** React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + react-router-dom v7.
- **Backend:** FastAPI (Python) + SQLAlchemy + Alembic, PostgreSQL.
- **Auth:** JWT (rotating refresh tokens) + Google OAuth + guest mode.

## Local development

Ports: **backend 8010**, **Postgres 5434** (Docker maps host 5434 → container 5432), **frontend 3002**.

```bash
# 1. Database
docker compose up -d            # starts postgres:16-alpine (container edu-cs-db)

# 2. Backend  (from ./backend)
cp .env.example .env            # then fill in secrets (see below)
python create_db.py             # bootstrap schema
alembic upgrade head            # run migrations
python seed_curriculum.py       # load the curriculum (spine + content.json)
python run.py                   # serves the API on http://127.0.0.1:8010

# 3. Frontend  (from repo root)
npm install
npm run dev                     # http://localhost:3002 (proxies /api → 8010)
```

Key backend env vars (see `backend/.env.example`): `SECRET_KEY`, `SESSION_SECRET_KEY`, `POSTGRES_*`,
`FRONTEND_URL`, `BACKEND_CORS_ORIGINS`, `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REDIRECT_URI`
(optional, for Google sign-in), and `GROQ_API_KEY` / `GROQ_API_URL` (optional, for the AI tutor — the app
degrades gracefully without it).

## Scripts

- `npm run dev` — Vite dev server (port 3002).
- `npm run build` — production build.
- `npm run preview` — preview the production build.
- `npm run lint` — TypeScript typecheck (`tsc --noEmit`).

## Project direction

See [`docs/FEATURE_BACKLOG.md`](docs/FEATURE_BACKLOG.md) for the prioritized roadmap of upcoming features, and
[`docs/ADVANCED_APP_ROADMAP.md`](docs/ADVANCED_APP_ROADMAP.md) for the longer-term product vision.
