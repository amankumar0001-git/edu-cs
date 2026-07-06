"""Request body-size cap (H2).

Rejects oversized request bodies with 413 *before* they are parsed, so a client
cannot post a 50 MB JSON blob and force the app to buffer/parse it. The check is
on the declared ``Content-Length``; every mainstream HTTP client (browsers,
fetch, axios, httpx, requests) sends it for a JSON body, which is the threat this
guards. Bodies sent without a Content-Length (chunked transfer) bypass this
header check and are instead bounded by the per-field Pydantic caps on the
schemas (e.g. ``notes`` in ``schemas/progress.py``) and the ASGI server limits.
"""
import structlog
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

logger = structlog.get_logger("request")

# 512 KB: generous for progress/notes/AI-prompt payloads, tiny vs. an abuse blob.
DEFAULT_MAX_BODY_BYTES = 512 * 1024


class BodySizeLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, *, max_body_bytes: int = DEFAULT_MAX_BODY_BYTES) -> None:
        super().__init__(app)
        self.max_body_bytes = max_body_bytes

    async def dispatch(self, request: Request, call_next) -> Response:
        content_length = request.headers.get("content-length")
        if content_length is not None:
            try:
                declared = int(content_length)
            except ValueError:
                declared = None
            if declared is not None and declared > self.max_body_bytes:
                logger.warning(
                    "request_body_too_large",
                    declared_bytes=declared,
                    limit_bytes=self.max_body_bytes,
                )
                return JSONResponse(
                    status_code=413,
                    content={"detail": "Request body too large"},
                )
        return await call_next(request)
