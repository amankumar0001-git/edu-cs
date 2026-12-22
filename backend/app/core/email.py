"""Transactional email (C3 password reset, H12 email verification).

Delivery events report only outcomes. Recovery links, recipients and relay
responses must stay private, including in development and on failure.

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
    host = (settings.EMAIL_HOST or "").strip()
    if not host:
        logger.error("email_send_failed", reason="smtp_unconfigured")
        return

    try:
        message = EmailMessage()
        message["Subject"] = subject
        message["From"] = f"{settings.EMAIL_FROM_NAME} <{settings.EMAIL_FROM}>"
        message["To"] = to
        message.set_content(text_body)
        if html_body:
            message.add_alternative(html_body, subtype="html")

        with smtplib.SMTP(host, settings.EMAIL_PORT, timeout=settings.EMAIL_TIMEOUT) as smtp:
            if settings.EMAIL_USE_TLS:
                smtp.starttls(context=ssl.create_default_context())
            if settings.EMAIL_USERNAME and settings.EMAIL_PASSWORD:
                smtp.login(settings.EMAIL_USERNAME, settings.EMAIL_PASSWORD)
            smtp.send_message(message)
        logger.info("email_sent")
    except Exception as exc:
        logger.error("email_send_failed", error_type=type(exc).__name__)
