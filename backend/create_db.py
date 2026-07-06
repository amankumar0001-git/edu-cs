#!/usr/bin/env python3
"""Deprecated bootstrap shim.

Alembic is the single source of truth for the schema. This script used to call
`Base.metadata.create_all`, which bypassed migrations and caused schema drift.
Use Alembic instead:

    alembic upgrade head        # create / migrate the schema
    python seed_curriculum.py   # load curriculum content

For a brand-new *local* database only, pass --force to create tables directly
from the models (then `alembic stamp head` so migrations line up).
"""
import sys


def main() -> None:
    if "--force" in sys.argv:
        from app.db.base import Base
        from app.db.session import engine

        Base.metadata.create_all(bind=engine)
        print(
            "Tables created directly from models. Now run `alembic stamp head` so "
            "future migrations apply cleanly."
        )
        return
    print(__doc__)
    print(
        "Refusing to create_all by default. Run `alembic upgrade head` instead, "
        "or pass --force for a throwaway local DB."
    )
    sys.exit(1)


if __name__ == "__main__":
    main()
