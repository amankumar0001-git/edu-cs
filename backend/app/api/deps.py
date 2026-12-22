from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jwt import InvalidTokenError
from sqlalchemy.orm import Session

from app import crud, models
from app.core import security
from app.core.config import settings
from app.db.session import get_db

reusable_oauth2 = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/auth/access-token"
)

_credentials_exception = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Could not validate credentials",
    headers={"WWW-Authenticate": "Bearer"},
)


def get_current_user(
    db: Session = Depends(get_db), token: str = Depends(reusable_oauth2)
) -> models.User:
    try:
        payload = security.decode_access_token(token)
    except InvalidTokenError:
        raise _credentials_exception

    if payload.get("type") != "access":
        raise _credentials_exception
    subject = payload.get("sub")
    # Access tokens are always minted with the numeric user id — reject anything else.
    if subject is None or not str(subject).isdigit():
        raise _credentials_exception

    # Newly issued access tokens share the refresh family's lifetime. Preserve
    # the short expiry window of previously issued v1 access tokens.
    sid = payload.get("sid")
    if sid is not None and (
        not isinstance(sid, int)
        or not crud.refresh_token.active_family(db, user_id=int(subject), family_id=sid)
    ):
        raise _credentials_exception

    user = crud.user.get(db, id=int(subject))
    if user is None or not user.is_active:
        raise _credentials_exception
    return user


def get_current_active_superuser(
    current_user: models.User = Depends(get_current_user),
) -> models.User:
    if not current_user.is_superuser:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Not enough privileges"
        )
    return current_user
