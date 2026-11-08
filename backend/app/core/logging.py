"""Structured logging via structlog.

JSON output in production (machine-parseable, correlates with the request-id
middleware), human-friendly console output in development. Call configure_logging()
once at startup before creating loggers.
"""
import logging
import sys

import structlog

from app.core.config import settings


def configure_logging() -> None:
    shared_processors = [
        structlog.contextvars.merge_contextvars,
        structlog.processors.add_log_level,
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.format_exc_info,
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

    # Route stdlib logging (uvicorn, sqlalchemy) through a plain stdout handler so
    # it interleaves sensibly with structlog output.
    logging.basicConfig(format="%(message)s", stream=sys.stdout, level=logging.INFO)
