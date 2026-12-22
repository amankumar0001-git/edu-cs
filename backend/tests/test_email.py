"""Unit tests for the gated SMTP sender (app.core.email)."""
from unittest.mock import Mock

from structlog.testing import capture_logs

from app.core import email as email_mod
from app.core.config import settings


def test_send_email_disabled_reports_failure_without_contacting_smtp(monkeypatch):
    monkeypatch.setattr(settings, "EMAIL_HOST", None)
    smtp = Mock()
    monkeypatch.setattr(email_mod.smtplib, "SMTP", smtp)
    with capture_logs() as events:
        email_mod.send_email("a@example.com", "subject", text_body="private message")
    smtp.assert_not_called()
    assert events == [
        {
            "event": "email_send_failed",
            "reason": "smtp_unconfigured",
            "log_level": "error",
        }
    ]


class _FakeSMTP:
    last = None

    def __init__(self, host, port, timeout=None):
        self.host = host
        self.port = port
        self.tls = False
        self.login_args = None
        self.sent = []
        _FakeSMTP.last = self

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def starttls(self, context=None):
        self.tls = True

    def login(self, user, password):
        self.login_args = (user, password)

    def send_message(self, message):
        self.sent.append(message)


def test_send_email_smtp_path(monkeypatch):
    monkeypatch.setattr(settings, "EMAIL_HOST", "smtp.test")
    monkeypatch.setattr(settings, "EMAIL_USERNAME", "user")
    monkeypatch.setattr(settings, "EMAIL_PASSWORD", "pass")
    monkeypatch.setattr(settings, "EMAIL_USE_TLS", True)
    monkeypatch.setattr(email_mod.smtplib, "SMTP", _FakeSMTP)

    with capture_logs() as events:
        email_mod.send_email(
            "to@x.com", "Subject", text_body="hello", html_body="<b>hi</b>"
        )
    assert events == [{"event": "email_sent", "log_level": "info"}]

    smtp = _FakeSMTP.last
    assert smtp.host == "smtp.test"
    assert smtp.tls is True
    assert smtp.login_args == ("user", "pass")
    assert len(smtp.sent) == 1
    assert smtp.sent[0]["To"] == "to@x.com"
    assert smtp.sent[0]["Subject"] == "Subject"


def test_send_email_swallows_smtp_errors(monkeypatch):
    # A mail-server outage must never raise into the caller (best-effort).
    monkeypatch.setattr(settings, "EMAIL_HOST", "smtp.test")

    def _raise(*a, **k):
        raise OSError("private relay diagnostic for to@x.com")

    monkeypatch.setattr(email_mod.smtplib, "SMTP", _raise)
    with capture_logs() as events:
        email_mod.send_email("to@x.com", "Subject", text_body="hello")
    assert events == [
        {
            "event": "email_send_failed",
            "error_type": "OSError",
            "log_level": "error",
        }
    ]
