#!/bin/sh
# Container entrypoint: apply migrations, then serve with gunicorn + uvicorn workers.
set -e

echo "[entrypoint] Applying database migrations (alembic upgrade head)..."
alembic upgrade head

# Optional idempotent curriculum seed (reconciles by natural key, preserves ids).
# Enable for a self-contained demo; disable + run as a one-shot job for multi-replica.
if [ "${SEED_ON_START:-false}" = "true" ]; then
    echo "[entrypoint] Seeding curriculum (SEED_ON_START=true)..."
    python seed_curriculum.py || echo "[entrypoint] WARNING: seed failed (continuing)."
fi

echo "[entrypoint] Starting gunicorn on :${PORT:-8010} with ${WEB_CONCURRENCY:-2} worker(s)..."
exec gunicorn app.main:app \
    -k uvicorn.workers.UvicornWorker \
    -b "0.0.0.0:${PORT:-8010}" \
    -w "${WEB_CONCURRENCY:-2}" \
    --timeout 60 \
    --access-logfile - \
    --error-logfile -
