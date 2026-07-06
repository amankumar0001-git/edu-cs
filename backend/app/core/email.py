"""Transactional email (C3 password reset, H12 email verification).

Provider-agnostic SMTP: point EMAIL_HOST at Resend / Postmark / SES / any SMTP
relay. When email is disabled (no EMAIL_HOST), the message is logged instead of
delivered, so local/dev flows still work end-to-end (grab the link from the log).

Sending is best-effort and MUST NOT raise into the request that triggered it —
callers run it as a background task; a mail outage should never 500 a signup or a
password-reset request (which must also not reveal whether the address exists).
"""
import smtplib
import ssl
from email.message import EmailMessage
from typing import Optional

import structlog

from app.core.config import settings

logger = structlog.get_logger("email")


def send_email(
    to: str,
    subject: str,
    *,
    text_body: str,
    html_body: Optional[str] = None,
) -> None:
    if not settings.email_enabled:
        # Disabled: log instead of send. `body` included so dev can copy the link.
        logger.info(
            "email_disabled_logged", to=to, subject=subject, body=text_body
        )
        return

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = f"{settings.EMAIL_FROM_NAME} <{settings.EMAIL_FROM}>"
    message["To"] = to
    message.set_content(text_body)
    if html_body:
        message.add_alternative(html_body, subtype="html")

    try:
        with smtplib.SMTP(
            settings.EMAIL_HOST, settings.EMAIL_PORT, timeout=settings.EMAIL_TIMEOUT
        ) as smtp:
            if settings.EMAIL_USE_TLS:
                smtp.starttls(context=ssl.create_default_context())
            if settings.EMAIL_USERNAME and settings.EMAIL_PASSWORD:
                smtp.login(settings.EMAIL_USERNAME, settings.EMAIL_PASSWORD)
            smtp.send_message(message)
        logger.info("email_sent", to=to, subject=subject)
    except Exception as exc:  # pragma: no cover - network failure path
        logger.error("email_send_failed", to=to, subject=subject, error=str(exc))
