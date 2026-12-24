"""Exercise log and monitoring boundaries with synthetic request data."""

import json
import logging
from unittest.mock import Mock

import pytest
import sentry_sdk
import structlog
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sentry_sdk._types import AnnotatedValue
from structlog.testing import capture_logs

from app import main
from app.core import email
from app.core.config import settings
from app.middleware.request_id import RequestIDMiddleware

MARKER = "synthetic-private-marker"


@pytest.mark.parametrize("host", [None, "smtp.example.test"])
def test_recovery_is_generic_and_private_on_delivery_failure(client, monkeypatch, host):
    monkeypatch.setattr(settings, "EMAIL_HOST", host)
    smtp = Mock(side_effect=OSError(MARKER))
    monkeypatch.setattr(email.smtplib, "SMTP", smtp)
    address = f"{MARKER}@example.com"
    signup = client.post(
        "/api/v1/auth/register", json={"email": address, "password": "test-password"}
    )
    assert signup.status_code == 200
    smtp.reset_mock()
    with capture_logs() as events:
        url = "/api/v1/auth/password-reset/request"
        known = client.post(url, json={"email": address})
        unknown = client.post(url, json={"email": "absent@example.com"})

    assert known.status_code == unknown.status_code == 202
    assert known.json() == unknown.json()
    assert smtp.call_count == int(bool(host))
    assert sum(e["event"] == "email_send_failed" for e in events) == 1
    assert MARKER not in str(events)
    assert "reset-password" not in str(events)


def test_access_event_uses_route_template_and_bounded_request_id(client, caplog):
    request_id = "integration-request-123"
    # HTTPX2 logs full targets at INFO by default, including any query parameters.
    with (
        caplog.at_level(logging.INFO),
        capture_logs(processors=[structlog.contextvars.merge_contextvars]) as events,
    ):
        response = client.get(
            f"/api/v1/curriculum/subjects/{MARKER}",
            params={"code": MARKER},
            headers={"Authorization": f"Bearer {MARKER}", "X-Request-ID": request_id},
        )
        unknown = client.get(
            f"/{MARKER}", headers={"X-Request-ID": f"{MARKER}@example.com"}
        )
    assert response.status_code == unknown.status_code == 404
    assert response.headers["x-request-id"] == request_id
    assert len(unknown.headers["x-request-id"]) == 32
    completed = [e for e in events if e["event"] == "request_completed"]
    # FastAPI exposes the route relative to its included curriculum router.
    assert [e["path"] for e in completed] == [
        "/subjects/{slug}",
        "unmatched",
    ]
    assert completed[0]["request_id"] == request_id
    assert MARKER not in str(events) + caplog.text


def test_unhandled_exception_keeps_correlation_without_exception_text():
    app = FastAPI()
    app.add_middleware(RequestIDMiddleware)
    app.add_exception_handler(Exception, main.unhandled_exception_handler)

    @app.get("/fail")
    def fail():
        raise RuntimeError(MARKER)

    with TestClient(app, raise_server_exceptions=False) as client, capture_logs() as events:
        response = client.get("/fail", headers={"X-Request-ID": "failed-request"})
    assert response.status_code == 500
    assert response.headers["x-request-id"] == "failed-request"
    error = next(e for e in events if e["event"] == "unhandled_exception")
    assert error["error_type"] == "RuntimeError"
    assert error["request_id"] == "failed-request"
    assert MARKER not in str(events) + response.text


@pytest.mark.parametrize("worker", ["uvicorn", "gunicorn"])
def test_worker_does_not_repeat_raw_requests_or_exceptions(worker):
    access = logging.getLogger(f"{worker}.access")
    assert not access.isEnabledFor(logging.INFO)
    error = logging.getLogger(f"{worker}.error")
    try:
        raise RuntimeError(MARKER)
    except RuntimeError as exc:
        record = error.makeRecord(
            error.name, logging.ERROR, __file__, 1, "Request %s", (MARKER,),
            (type(exc), exc, exc.__traceback__),
        )
    assert error.filter(record)
    assert MARKER not in logging.Formatter().format(record)


def test_worker_websocket_request_does_not_leak_query(caplog):
    error = logging.getLogger("uvicorn.error")
    with caplog.at_level(logging.INFO, logger=error.name):
        error.info('%s - "WebSocket %s" 403', "test", f"/ws?code={MARKER}")
    assert "WebSocket handshake" in caplog.text
    assert MARKER not in caplog.text


def test_sentry_filters_errors_and_traces_before_delivery(monkeypatch):
    init = Mock()
    monkeypatch.setattr(sentry_sdk, "init", init)
    monkeypatch.setattr(settings, "SENTRY_DSN", "synthetic")
    main._init_sentry()
    options = init.call_args.kwargs
    assert not options["send_default_pii"]
    assert not options["include_local_variables"]
    assert options["max_request_body_size"] == "never"
    event = {
        "event_id": "abc",
        "request": {"headers": {"Authorization": MARKER}, "data": MARKER},
        "user": {"email": MARKER},
        "breadcrumbs": {"values": [{"message": MARKER}]},
        "extra": {"student_notes": MARKER},
        "transaction": f"/auth?code={MARKER}",
        "contexts": {"trace": {"trace_id": "trace", "data": {"url": MARKER}}},
    }
    frame = {"function": "send_email", "lineno": 10, "vars": {"body": MARKER}}
    error = {
        "type": "ValueError", "value": MARKER, "stacktrace": {"frames": [frame]}
    }
    cleaned = options["before_send"](
        {**event, "exception": {"values": [error]}}, {}
    )
    assert cleaned["exception"]["values"][0]["stacktrace"]["frames"] == [
        {"function": "send_email", "lineno": 10}
    ]
    span = {"op": "http.client", "description": MARKER, "data": {"body": MARKER}}
    trace = options["before_send_transaction"](
        {**event, "type": "transaction", "spans": [span]}, {}
    )
    assert trace["spans"] == [{"op": "http.client"}]
    assert trace["contexts"]["trace"]["trace_id"] == "trace"
    truncated = options["before_send_transaction"](
        {**event, "type": "transaction", "spans": AnnotatedValue.removed_because_over_size_limit(MARKER)},
        {},
    )
    assert "spans" not in truncated
    assert MARKER not in json.dumps([cleaned, trace, truncated])
