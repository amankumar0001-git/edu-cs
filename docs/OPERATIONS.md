# Lattice — Operations Runbook

Operational SOPs for running Lattice in production: database backup & restore
(C2), the mandatory restore drill, and secret rotation (M21). Keep this doc in
sync with `docker-compose.yml`, `scripts/backup.sh`, and `scripts/restore.sh`.

---

## 1. Database backup (C2)

**What runs:** `scripts/backup.sh` does `pg_dump | gzip | rclone copy` to an
off-site object store (Backblaze B2, S3, etc.). It keeps the last `LOCAL_RETENTION`
(7) dumps locally and prunes off-site copies older than `REMOTE_RETENTION_DAYS` (30).

**Off-site is mandatory.** A copy that lives only on the same host/volume as the
database is not a backup — one `docker compose down -v` destroys both. The script
prints a loud `WARNING` and the dump stays local-only if `RCLONE_REMOTE` is unset.

### One-time setup

1. **Create a bucket** on your provider (e.g. a B2 bucket `lattice-backups`).
2. **Configure the rclone remote** and save it to `./rclone.conf` (gitignored):
   ```bash
   rclone config           # create a remote named e.g. "b2"
   # or copy an existing config into ./rclone.conf
   ```
3. **Set the target** in the environment the compose stack reads:
   ```bash
   export RCLONE_REMOTE="b2:lattice-backups"     # remote:bucket[/prefix]
   # optional: export BACKUP_INTERVAL_SECONDS=86400   REMOTE_RETENTION_DAYS=30
   ```

### Enable the scheduled backup

The `backup` service is **opt-in** behind a compose profile so it never starts by
accident:

```bash
docker compose --profile backup up -d backup
docker compose logs -f backup          # confirm "[backup] done: lattice-…"
```

It loops `scripts/backup.sh` every `BACKUP_INTERVAL_SECONDS` (default nightly).

### Run a backup on demand

```bash
docker compose --profile backup run --rm backup sh /scripts/backup.sh
```

### Alternative: host cron (instead of the looping service)

```cron
# /etc/cron.d/lattice-backup — 02:15 UTC nightly
15 2 * * *  root  cd /opt/lattice && RCLONE_REMOTE=b2:lattice-backups \
  docker compose --profile backup run --rm backup sh /scripts/backup.sh >> /var/log/lattice-backup.log 2>&1
```

---

## 2. Restore

`scripts/restore.sh` requires an explicit, new `RESTORE_DB` on a verified recovery host. It refuses an existing database. Obtain operator approval, verify the dump and use a separate database for each drill. See [rollback and recovery](../ROLLBACK_PLAN.md).

```bash
# 1. Pull the dump you want from off-site (list first if unsure):
rclone lsf b2:lattice-backups
rclone copy b2:lattice-backups/lattice-roadmap-<stamp>.sql.gz .

# 2. Restore into a SCRATCH db first (never straight over prod):
docker compose --profile backup run --rm -v "$PWD:/dumps" backup \
  sh -c 'RESTORE_DB=roadmap_restore sh /scripts/restore.sh /dumps/lattice-roadmap-<stamp>.sql.gz'

# 3. Verify, reconcile changes and request approval before switching traffic.
```

`restore.sh` uses `--single-transaction` + `ON_ERROR_STOP=on`, so a bad dump
aborts cleanly instead of half-applying.

---

## 3. Restore drill (MANDATORY — do this before you rely on backups)

A backup you have never restored is a hope, not a backup. Run this drill once now,
and again whenever the schema or the backup tooling changes. Record the date + who
ran it at the bottom of this file.

1. Take a fresh backup: `docker compose --profile backup run --rm backup sh /scripts/backup.sh`.
2. Confirm the file landed off-site: `rclone lsf "$RCLONE_REMOTE"`.
3. Restore it into a scratch DB (`RESTORE_DB=roadmap_drill`, section 2).
4. Verify data survived:
   ```bash
   docker compose exec db psql -U postgres -d roadmap_drill -c 'SELECT count(*) FROM "user";'
   docker compose exec db psql -U postgres -d roadmap_drill -c 'SELECT count(*) FROM user_progress;'
   ```
   Counts should match production (± the transactions since the dump).
5. Drop the scratch DB: `docker compose exec db dropdb -U postgres roadmap_drill`.

**Drill log:**

| Date (UTC) | Operator | Dump restored | Result |
|---|---|---|---|
| _pending — run the first drill and record it here_ | | | |

---

## 4. Secret rotation SOP (M21)

`SECRET_KEY` signs access and exchange JWTs. Refresh tokens are opaque and stored
as hashes. `SESSION_SECRET_KEY` signs
the OAuth session cookie. Rotating either naively invalidates every outstanding
token/session at once (all users force-logged-out, in-flight OAuth flows break).

**Rotate on a schedule, and immediately on suspected compromise.**

### `SESSION_SECRET_KEY` (low blast radius)

Only affects in-flight OAuth logins (seconds-long). Rotate directly:

1. Generate: `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
2. Set the new value; restart the backend. A user mid-Google-login just retries.

### `SECRET_KEY` (high blast radius — needs a dual-secret window)

The current code verifies with a single `SECRET_KEY`. For a zero-forced-logout
rotation, land a small change first: verify tokens against **both** the new and a
previous `SECRET_KEY_OLD`, sign only with the new one. Then:

1. Generate a new key. Move the current key to `SECRET_KEY_OLD`, set the new one as
   `SECRET_KEY`. Deploy. New tokens are signed with the new key; old tokens still
   verify against `SECRET_KEY_OLD`.
2. Wait past `REFRESH_TOKEN_EXPIRE_MINUTES` (30 days) so every old token has rotated
   or expired.
3. Remove `SECRET_KEY_OLD`. Deploy. Rotation complete, nobody was logged out.

For an **emergency** rotation (key leaked), skip the window: set a new `SECRET_KEY`
and deploy. Every user re-authenticates — acceptable cost to burn a leaked key.

> The dual-secret verification path is not yet implemented (single-key today). Wire
> `SECRET_KEY_OLD` into `app/core/security.decode_access_token` before the first
> zero-downtime rotation. Tracked as M21.

## 5. First deploy & environment checklist

### Release before starting API replicas

Use a trusted runner with the exact application revision and the intended target
database. Confirm the database identity without logging its connection string.
Check the backup and verify that the previous application can run against the new
schema during the rollout. Defer incompatible changes to a later release.

From `backend/`, run **one** of the following commands per release.

- For an empty installation, run `python release.py --seed`.
- For an existing installation, run `python release.py`.

Then run `python release.py --check`. The release holds a PostgreSQL advisory
lock during the migration and optional initial import. A repeated seed preserves
existing content. An incomplete catalog or duplicate progress requires operator
review. Stop rollout on any failed check. Reconcile data on a scratch copy
before attempting a repair. Do not delete learner rows or force a revision stamp.

The API entrypoint checks the schema and catalog read-only before Gunicorn
starts. Keep old replicas serving until the replacement passes readiness. On
failure, retain the previous compatible image and diagnose the failed step.
If an older image still seeds on startup, explicitly set `SEED_ON_START=false`
before restarting it to preserve editor changes.
Obtain approval before any destructive downgrade or restore.

Set `POSTGRES_PASSWORD` privately before using Compose, backup or restore. All
three use the same database login. For existing volumes, coordinate a password
change with the database owner before changing the configured value.

The Docker image accepts `release --seed`, `release` and `release --check`
as arguments. Compose waits for the one-shot release service before starting
the API. For a fresh local Compose database, run the first command below.
For subsequent releases, leave `SEED_ON_START` unset or false.

```bash
SEED_ON_START=true docker compose up --build  # initial install only
docker compose up --build                    # subsequent releases
```

The free Render blueprint disables automatic deployments. Run the release and
check commands from a trusted runner before manually deploying that revision.
Confirm the actual dashboard configuration before sending traffic.

**Required in production** (the backend fail-closes without the first two):

- [ ] `ENVIRONMENT=production` — turns on secure cookies and the secret check.
- [ ] `SECRET_KEY` and `SESSION_SECRET_KEY` — stable, high-entropy, **distinct** values
      (`python -c "import secrets; print(secrets.token_urlsafe(48))"`). Never the dev defaults.
- [ ] `POSTGRES_PASSWORD` (or `DATABASE_URL`) — a real managed-Postgres URL is accepted
      (`postgres://…`, portless) and normalized automatically.
- [ ] `VITE_PUBLIC_SITE_URL=https://your-domain` — baked into OG/canonical/sitemap at build.
- [ ] `BACKEND_CORS_ORIGINS` + `FRONTEND_URL` = your public origin(s).

**Recommended:**

- [ ] `REDIS_URL` — shared rate-limit store (in-memory limits are per-worker without it).
- [ ] `GROQ_API_KEY` — enables the AI tutor + quiz (both 503 gracefully when unset).
- [ ] `SENTRY_DSN` — error monitoring (off when blank).
- [ ] `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REDIRECT_URI` — Google sign-in.
- [ ] Configure an SMTP relay for password reset and verification. Missing SMTP causes
      a delivery failure. Check the redacted event and test delivery to a synthetic inbox.
- [ ] Enable nightly backups (§1) and **run the restore drill (§3) at least once**.

**Post-deploy smoke test:** `GET /health` (liveness), `GET /readyz` (DB ping + AI/redis
config), then load the SPA and confirm sign-in + progress sync.

## 6. Phase 1 privacy and release checks

1. In a clean checkout build both CI images, then run
   `python scripts/check_log_privacy.py` from the root. Use an isolated Docker
   host. Check the same paths through the staging load balancer with synthetic
   requests. Inspect results using the provider's restricted tools. Confirm the
   status, latency and request ID remain visible without query strings, email,
   bodies, authorization, cookies, provider replies or reset links. Verify
   worker, proxy, hosting access logs and telemetry separately.
2. Have the security owner review access and retention for historical application,
   proxy, hosting and error-monitoring logs. Determine the exposure window and
   whether recovery links were accessible while valid. Follow the incident
   process to invalidate affected material and document containment. Keep raw
   records out of issues, build artifacts, chat and this repository.
3. For each historical scanner hit, use a restricted incident record containing
   the redacted identifier, rule, owner, disposition and evidence. Obtain
   revocation or rotation confirmation from the issuer for real credentials.
   Require individual review of suspected dependency fixtures. A clean current
   tree alone cannot close history. Get approval before rewriting history.
4. On the proposed revision, require the checks from
   [CI](../.github/workflows/ci.yml) on protected branches. Include
   `secret-scan`, `backend-static (lint)`, `backend-static (types)`,
   `backend-static (dependencies)`, `backend`, `frontend` and `docker-build`.
   Check the displayed job names and retain the run URLs with the release SHA.
   Block promotion while a finding remains unresolved or a required job fails.
