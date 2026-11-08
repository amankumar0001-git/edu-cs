"""Unit tests for the gated SMTP sender (app.core.email)."""
from app.core import email as email_mod
from app.core.config import settings


def test_send_email_disabled_is_a_noop(monkeypatch):
    # No EMAIL_HOST in test → disabled: logs and returns without touching SMTP.
    monkeypatch.setattr(settings, "EMAIL_HOST", None)

    def _boom(*a, **k):  # SMTP must never be constructed when disabled
        raise AssertionError("SMTP should not be used when email is disabled")

    monkeypatch.setattr(email_mod.smtplib, "SMTP", _boom)
    email_mod.send_email("a@b.com", "hi", text_body="body")  # must not raise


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

    email_mod.send_email("to@x.com", "Subject", text_body="hello", html_body="<b>hi</b>")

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
        raise OSError("connection refused")

    monkeypatch.setattr(email_mod.smtplib, "SMTP", _raise)
    email_mod.send_email("to@x.com", "Subject", text_body="hello")  # must not raise
