from authlib.integrations.starlette_client import OAuth

from app.core.config import settings

oauth = OAuth()


def _register_google() -> bool:
    """Register the Google OIDC client if credentials are configured.
    Returns True when Google login is available."""
    if not (settings.GOOGLE_CLIENT_ID and settings.GOOGLE_CLIENT_SECRET):
        return False
    oauth.register(
        name="google",
        client_id=settings.GOOGLE_CLIENT_ID,
        client_secret=settings.GOOGLE_CLIENT_SECRET,
        server_metadata_url="https://accounts.google.com/.well-known/openid-configuration",
        client_kwargs={"scope": "openid email profile"},
    )
    return True


google_enabled = _register_google()
