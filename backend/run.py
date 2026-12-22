#!/usr/bin/env python3

import os

import uvicorn


def main() -> None:
    reload_enabled = os.getenv("UVICORN_RELOAD", "0").lower() in {"1", "true", "yes", "on"}
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8010,
        reload=reload_enabled,
        log_level="info",
        access_log=False,  # RequestIDMiddleware emits one safe structured access log.
    )


if __name__ == "__main__":
    main()
