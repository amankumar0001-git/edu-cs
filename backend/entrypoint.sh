#!/bin/sh
# Only the explicit one-shot release job can change the schema or seed content.
set -eu

if [ "${1:-}" = "release" ]; then
    shift
    if [ "$#" -eq 0 ] && [ "${SEED_ON_START:-false}" = "true" ]; then
        set -- --seed
    fi
    exec python release.py "$@"
fi

python release.py --check

# When running behind a trusted reverse proxy (TRUST_PROXY_HEADERS=true), tell the
# uvicorn workers to honor X-Forwarded-* so request.client.host is the real client
# (not the proxy). Only the proxy can reach this port on the internal network, so
# trusting all upstreams (*) is safe; override with FORWARDED_ALLOW_IPS if needed.
PROXY_ARGS=""
if [ "${TRUST_PROXY_HEADERS:-false}" = "true" ]; then
    PROXY_ARGS="--forwarded-allow-ips=${FORWARDED_ALLOW_IPS:-*}"
    echo "[entrypoint] Trusting proxy headers (forwarded-allow-ips=${FORWARDED_ALLOW_IPS:-*})."
fi

echo "[entrypoint] Starting gunicorn on :${PORT:-8010} with ${WEB_CONCURRENCY:-2} worker(s)..."
exec gunicorn app.main:app \
    -k uvicorn.workers.UvicornWorker \
    -b "0.0.0.0:${PORT:-8010}" \
    -w "${WEB_CONCURRENCY:-2}" \
    --timeout 60 \
    ${PROXY_ARGS} \
    --error-logfile -
