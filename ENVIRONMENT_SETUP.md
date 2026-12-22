# Running Lattice locally

The root package builds React 19 with Vite. FastAPI, SQLAlchemy and Alembic run from `backend/`. The database is PostgreSQL. Redis provides shared rate counters in Compose. A guest can start a lesson using the bundled public curriculum without creating an account.

## Private configuration

Create the root `.env` yourself using [the tracked template](.env.example) as a guide.
Keep both example files free of credentials. Keep keys out of `public/` and all `VITE_`
variables because browser builds expose those values.

* **Docker Compose** reads the root `.env`. Set `POSTGRES_PASSWORD` before startup.
  Choose a unique password for a new volume. Use the database's existing password for
  an existing volume. Editing configuration alone cannot rotate that database login.
* **Native FastAPI** reads the root `.env`, then optional `backend/.env` overrides,
  then process variables. Avoid defining a secret in more than one place. The
  [backend template](backend/.env.example) lists advanced settings. A native process
  can supply `DATABASE_URL` instead of separate PostgreSQL fields. Set
  `ENVIRONMENT=test` in the test process before imports to skip both local files.
* **Online tutoring** uses `GROQ_API_KEY` on the API server. Leave it empty for
  offline practice. The app has no NVIDIA or xAI Grok integration. Do not reuse
  keys across providers. Store production settings in the host's secret manager.

Before committing, run `python -I scripts/check_secrets.py` from the project root.
It checks the proposed Git index, including forced additions. A reported entry number
is the one-based position in `git ls-files --stage`. Keep the listing local.
CI also runs this check and Gitleaks. If a key was public, revoke it with its issuer,
check usage, and replace it privately. Removing it from the latest version does
not invalidate earlier copies.

## Preview the interface

Use a clean credential-free checkout, Node 24.14.0 and the root lockfile. Run these commands from the repository root.

```powershell
npm ci --include=dev
npm run dev
```

Open [localhost on port 3002](http://localhost:3002) and choose **Start first lesson**. Use the shared-device checkbox for temporary study. To exercise the service worker use `npm run build` then `npm run preview` after stopping the dev server. The two servers share the same port. Clear only the disposable browser profile after testing. Clearing an ordinary browser profile can erase guest progress.

## Preview with a real local API

Use a fresh project with an empty PostgreSQL volume. Check that no existing database, ports or container names belong to another stack. From the root use the following PowerShell commands only on a first installation.

```powershell
$env:SEED_ON_START = "true"
docker compose up --build -d
Remove-Item Env:SEED_ON_START
docker compose ps
```

Open the same URL as above. The frontend container serves the built site and proxies the API. Do not run Vite on the same port. `docker compose stop` stops the stack and preserves volumes. Subsequent starts use `docker compose up -d`. Use the [operations procedure](docs/OPERATIONS.md) for an existing database. Compose development database defaults are unsuitable for a shared host.

For native development use Python 3.11.14 in a clean virtual environment in a separate checkout. From `backend/` install `python -m pip install -r requirements-dev.txt`. Set the process environment **before importing the application**. Use a new disposable PostgreSQL database and a non-superuser owner for the test schema. Supply its URL through `DATABASE_URL`. Never point the tests at an existing student database. Run `python release.py --seed` then `python release.py --check` for the fresh target. Run `python run.py` alongside Vite. Check [API health through the frontend](http://localhost:3002/api/health) and [database readiness](http://127.0.0.1:8010/readyz).

## Configure optional services

Use [.env.example](.env.example) for public build variables and Compose interpolation, and [backend/.env.example](backend/.env.example) for the API. Do not paste secret values in tickets, source code, shell history or build arguments. Use the operator's secret store. All `VITE_` values are public.

| Feature | Required settings and checks |
| --- | --- |
| Browser sessions | Prefer a single visible origin proxying `/api`. Leave `VITE_API_BASE_URL` blank. Use `FRONTEND_URL=http://localhost:3002` and the same value for `BACKEND_CORS_ORIGINS`. Keep the hostname consistent across tabs, provider and API. Configure independent stable signing keys before using multiple workers or expecting sessions to survive restarts. |
| Google sign-in and signup | Create separate web clients per environment. Set server-side `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GOOGLE_REDIRECT_URI`. Register exactly `http://localhost:3002/api/v1/auth/google/callback` for local development. Production uses the public HTTPS origin with the same path. Preserve the state cookie on the return request. Check `/api/v1/auth/google/status` through the browser origin. A positive status checks configuration only. See [Google's redirect requirements](https://developers.google.com/identity/protocols/oauth2/web-server). |
| Online tutoring | Set `GROQ_API_KEY` only on the API. Check the chosen chat and quiz models against the operator's existing account, verify retention terms and keep request, token and spending caps enabled. No key is needed for local practice. |
| Email | Set the SMTP host, port, TLS, credentials and sender on the server. Confirm delivery in an isolated mail sink before opening registration. |
| Support | Set a monitored public mailbox in `VITE_SUPPORT_EMAIL` at build time. Otherwise Contact points learners to the site operator. |
| Diagnostics | Leave the DSNs empty unless the operator has reviewed redaction and service retention. Keep tracing off. |

Use separate HTTPS origins, databases, Redis instances, signing keys, OAuth clients and provider credentials for staging and production. Set `ENVIRONMENT` explicitly. The Vercel rewrite includes a specific hosted API and must be replaced for an isolated preview. Never run local tests against it. Review the [production checklist](PRODUCTION_CHECKLIST.md) before any release.
