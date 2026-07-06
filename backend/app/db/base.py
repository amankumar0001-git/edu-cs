from app.db.base_class import Base  # noqa
from app.db.session import engine  # noqa

# Import all models here so that they are registered with SQLAlchemy
from app.models import (  # noqa
    ai_usage,
    curriculum,
    email_token,
    oauth_exchange,
    progress,
    refresh_token,
    user,
)