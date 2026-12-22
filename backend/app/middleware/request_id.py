"""Request-id + access-log middleware.

Reads or generates an ``X-Request-ID``, binds it with the method into
structlog's contextvars so every log line emitted while handling the request is
correlated, echoes the id on the response, and logs one access line per request.
Added last in main.py so it is the outermost middleware.
"""
import re
import time
import uuid

import structlog
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response

logger = structlog.get_logger("request")
_REQUEST_ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}")


class RequestIDMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        request_id = request.headers.get("X-Request-ID", "")
        if not _REQUEST_ID.fullmatch(request_id):
            request_id = uuid.uuid4().hex
        request.state.request_id = request_id
        structlog.contextvars.clear_contextvars()
        structlog.contextvars.bind_contextvars(
            request_id=request_id,
            method=request.method,
        )
        start = time.perf_counter()
        try:
            response = await call_next(request)
            response.headers["X-Request-ID"] = request_id
            response.headers["X-Content-Type-Options"] = "nosniff"
            response.headers["Referrer-Policy"] = "no-referrer"
            # Only public curriculum handlers explicitly opt into HTTP caching.
            if not response.headers.get("Cache-Control", "").startswith("public,"):
                response.headers["Cache-Control"] = "no-store"
            logger.info(
                "request_completed",
                path=getattr(request.scope.get("route"), "path", "unmatched"),
                status_code=response.status_code,
                duration_ms=round((time.perf_counter() - start) * 1000, 2),
            )
            return response
        finally:
            structlog.contextvars.clear_contextvars()
