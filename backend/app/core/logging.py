"""Structured logging via structlog.

JSON output in production (machine-parseable, correlates with the request-id
middleware), human-friendly console output in development. Call configure_logging()
once at startup before creating loggers.
"""
from __future__ import annotations

import logging
import sys
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, cast

import structlog
from structlog.typing import Processor

from app.core.config import settings

if TYPE_CHECKING:
    from sentry_sdk._types import Event, Hint


def _keep(data: Mapping[str, Any], *keys: str) -> dict[str, Any]:
    return {key: data[key] for key in keys if key in data}


def scrub_sentry_event(event: Event, hint: Hint) -> Event:
    """Allow only diagnostics that cannot carry a request, response or local variables."""
    safe = _keep(
        event, "type", "event_id", "timestamp", "start_timestamp", "platform",
        "level", "release", "environment", "dist", "sdk",
    )
    # SDK integrations can copy URLs and payloads into spans or breadcrumbs.
    # Keep trace timing and frame locations, excluding free-form messages.
    span_fields = (
        "trace_id", "span_id", "parent_span_id", "op", "status", "start_timestamp",
        "timestamp",
    )
    trace = event.get("contexts", {}).get("trace")
    if trace:
        safe["contexts"] = {"trace": _keep(trace, *span_fields)}
    spans = event.get("spans")
    # A truncated Sentry value can be an AnnotatedValue instead of a list.
    if isinstance(spans, list):
        safe["spans"] = [_keep(span, *span_fields) for span in spans]
    if "transaction" in event:
        source = event.get("transaction_info", {}).get("source")
        safe["transaction"] = event["transaction"] if source == "route" else "request"

    exceptions = []
    for exception in event.get("exception", {}).get("values", []):
        error = _keep(exception, "type", "module")
        frames = exception.get("stacktrace", {}).get("frames", [])
        if frames:
            error["stacktrace"] = {"frames": [
                _keep(frame, "filename", "module", "function", "lineno", "in_app")
                for frame in frames
            ]}
        exceptions.append(error)
    if exceptions:
        safe["exception"] = {"values": exceptions}
    elif event.get("type") != "transaction":
        safe["message"] = "Application event"
    return cast("Event", safe)


class _WorkerErrorFilter(logging.Filter):
    """Keep the worker's duplicate 500 and WebSocket logs free of request data."""

    def filter(self, record: logging.LogRecord) -> bool:
        if record.exc_info or record.exc_text:
            record.msg = "Worker exception"
            record.args = ()
            record.exc_info = record.exc_text = record.stack_info = None
        elif "WebSocket" in str(record.msg) and record.args:
            # Uvicorn logs handshake targets, including queries, via uvicorn.error.
            record.msg = "WebSocket handshake"
            record.args = ()
        return True


_worker_error_filter = _WorkerErrorFilter()


def configure_logging() -> None:
    shared_processors: list[Processor] = [
        structlog.contextvars.merge_contextvars,
        structlog.processors.add_log_level,
        structlog.processors.TimeStamper(fmt="iso"),
    ]

    renderer = (
        structlog.processors.JSONRenderer()
        if settings.IS_PRODUCTION
        else structlog.dev.ConsoleRenderer()
    )

    structlog.configure(
        processors=[*shared_processors, renderer],
        wrapper_class=structlog.make_filtering_bound_logger(logging.INFO),
        logger_factory=structlog.PrintLoggerFactory(file=sys.stdout),
        cache_logger_on_first_use=True,
    )

    # The framework logs full targets (including query strings) at INFO.
    # RequestIDMiddleware provides the structured access event instead.
    for name in ("uvicorn.access", "gunicorn.access"):
        logging.getLogger(name).disabled = True
    for name in ("uvicorn.error", "gunicorn.error"):
        logging.getLogger(name).addFilter(_worker_error_filter)
    # Neither transport should log full request URLs (including OAuth parameters).
    for name in ("httpx", "httpx2"):
        logging.getLogger(name).setLevel(logging.WARNING)
    logging.basicConfig(format="%(message)s", stream=sys.stdout, level=logging.INFO)
