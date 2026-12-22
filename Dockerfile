# syntax=docker/dockerfile:1
# --- Backend image: multi-stage, non-root, healthchecked -----------------------

FROM python:3.11.14-slim AS builder
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1
RUN apt-get update \
    && apt-get install -y --no-install-recommends build-essential libpq-dev \
    && rm -rf /var/lib/apt/lists/*
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
COPY backend/requirements.txt /tmp/requirements.txt
RUN python -m pip install -r /tmp/requirements.txt && python -m pip check


FROM python:3.11.14-slim AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8010 \
    PATH="/opt/venv/bin:$PATH"
RUN apt-get update \
    && apt-get install -y --no-install-recommends libpq5 curl \
    && rm -rf /var/lib/apt/lists/* \
    && adduser --system --group --home /app app
COPY --from=builder /opt/venv /opt/venv
WORKDIR /app/backend
COPY backend/ /app/backend/
RUN chmod +x /app/backend/entrypoint.sh && chown -R app:app /app
USER app
EXPOSE 8010
HEALTHCHECK --interval=30s --timeout=3s --start-period=25s --retries=3 \
    CMD curl -fsS "http://localhost:${PORT:-8010}/health" || exit 1
ENTRYPOINT ["/app/backend/entrypoint.sh"]
