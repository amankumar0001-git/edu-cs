#!/usr/bin/env python3
"""Promote an existing account to superuser (H11 admin CMS bootstrap).

The self-serve path is ADMIN_EMAILS in .env (auto-promotes on register/OAuth
sign-in). Use this script instead when: the account already exists, you can't
add ADMIN_EMAILS before signup, or you're revoking access.

Usage:
    python create_superuser.py user@example.com          # promote
    python create_superuser.py user@example.com --revoke  # demote
"""
import argparse
import sys

from app.crud.user import user as crud_user
from app.db.session import SessionLocal


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("email", help="Email of an existing account")
    parser.add_argument(
        "--revoke", action="store_true", help="Demote instead of promote"
    )
    args = parser.parse_args()

    db = SessionLocal()
    try:
        account = crud_user.get_by_email(db, email=args.email)
        if account is None:
            print(f"No account found for {args.email!r}.", file=sys.stderr)
            return 1
        account.is_superuser = not args.revoke
        db.add(account)
        db.commit()
        verb = "Revoked superuser from" if args.revoke else "Promoted"
        print(f"{verb} {args.email} (user id {account.id}).")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
