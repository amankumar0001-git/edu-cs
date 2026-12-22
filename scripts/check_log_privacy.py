"""Smoke-test the two CI images on an isolated network, without publishing ports."""
import json
import os
import re
import secrets
import subprocess
import sys
import time
from contextlib import ExitStack
from http.client import HTTPConnection
from pathlib import Path

API = "lattice-backend:ci"
WEB = "lattice-frontend:ci"
MARKER = "synthetic-privacy-marker"


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def probe(offline):
    """Run inside the test network. Never print HTTP responses or auth material."""
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {MARKER}",
        "X-Request-ID": MARKER,
        "Referer": f"https://example.test/?code={MARKER}",
    }

    def request(path, expected, payload=None):
        conn = HTTPConnection("frontend", 8080, timeout=10)
        try:
            body = json.dumps(payload) if payload else None
            conn.request("POST" if body else "GET", f"{path}?code={MARKER}", body, headers)
            response = conn.getresponse()
            require(response.status == expected, "Unexpected HTTP status")
            return response.getheader("X-Request-ID"), response.read()
        finally:
            conn.close()

    if offline:
        request("/api/v1/auth/register", 502)
        return

    request("/", 200)
    address = f"{MARKER}@example.com"
    request("/api/v1/auth/register", 200, {"email": address, "password": secrets.token_hex(16)})
    path = "/api/v1/auth/password-reset/request"
    request_id, known = request(path, 202, {"email": address})
    _, unknown = request(path, 202, {"email": "unknown@example.com"})
    require(known == unknown, "Recovery responses differ")
    require(re.fullmatch(r"[a-f0-9]{32}", request_id or ""), "Missing proxy request ID")
    print(request_id)


def check_images():
    network = "privacy-" + secrets.token_hex(8)
    db, api, web = (network + suffix for suffix in ("-pg", "-api", "-web"))
    # Explicitly pass only synthetic settings to the containers.
    env = {**os.environ, **{
        name: secrets.token_hex(48)
        for name in ("POSTGRES_PASSWORD", "SECRET_KEY", "SESSION_SECRET_KEY")
    }}

    def docker(*args, stdin=None):
        result = subprocess.run(
            ["docker", *args], env=env, input=stdin, text=True, capture_output=True, timeout=180
        )
        require(result.returncode == 0, f"Docker {args[0]} failed during {stage}")
        return result.stdout + result.stderr

    def wait_ready(container, *command):
        # On Desktop the CLI itself can take longer than the first probe.
        # Keep the readiness deadline bounded and report which stage stalled.
        deadline = time.monotonic() + 180
        while time.monotonic() < deadline:
            try:
                result = subprocess.run(
                    ["docker", "exec", container, *command], capture_output=True,
                    timeout=max(1, min(45, deadline - time.monotonic())),
                )
            except subprocess.TimeoutExpired:
                continue
            if result.returncode == 0:
                return
            time.sleep(1)
        raise SystemExit(f"Timeout during {stage}")

    with ExitStack() as cleanup:
        stage = "network setup"
        docker("network", "create", "--internal", network)
        cleanup.callback(docker, "network", "rm", network)
        run = ("run", "--network", network)

        def start(name, alias, *args):
            docker(*run, "-d", "--name", name, "--network-alias", alias, *args)
            cleanup.callback(docker, "rm", "-fv", name)

        stage = "database startup"
        start(db, "db", "--tmpfs", "/var/lib/postgresql/data", "-e", "POSTGRES_PASSWORD",
              "postgres:16-alpine")
        wait_ready(db, "pg_isready", "-h", "127.0.0.1", "-U", "postgres")
        stage = "initial migration and seed"
        backend = (
            "-e", "POSTGRES_SERVER=db", "-e", "POSTGRES_DB=postgres", "-e", "POSTGRES_PASSWORD",
            "-e", "SECRET_KEY", "-e", "SESSION_SECRET_KEY", "-e", "ENVIRONMENT=production",
            "-e", "SCHEDULER_ENABLED=false", "-e", "RATE_LIMIT_ALLOW_INMEMORY=true",
            "-e", "WEB_CONCURRENCY=1", API,
        )
        docker(*run, "--rm", *backend, "release", "--seed")
        stage = "worker startup"
        start(api, "backend", *backend)
        wait_ready(api, "curl", "-fsS", "http://127.0.0.1:8010/readyz")
        stage = "proxy startup"
        start(web, "frontend", WEB)
        wait_ready(web, "wget", "-qO-", "http://127.0.0.1:8080/")

        # Use the API image as a Python client so the test network needs no host ports.
        stage = "recovery requests"
        client = (*run, "--rm", "-i", "--entrypoint", "python", API, "-")
        script = Path(__file__).read_text(encoding="utf-8")
        request_id = docker(*client, "online", stdin=script).strip()
        require(re.fullmatch(r"[a-f0-9]{32}", request_id), "Missing proxy request ID")
        stage = "proxy error handling"
        docker("stop", api)
        docker(*client, "offline", stdin=script)
        docker("stop", web)

        stage = "log verification"
        worker, proxy = docker("logs", api), docker("logs", web)
        for source in (worker, proxy):
            require(request_id in source, "Expected correlated access event")
            for private in (MARKER, "reset-password#", "verify-email/confirm?", "Bearer "):
                require(private not in source, "Private data in worker or proxy logs")
        require("smtp_unconfigured" in worker, "Missing delivery failure event")
        require('"status":502' in proxy, "Missing upstream failure event")
        stage = "cleanup"
    print("Worker and proxy log privacy checks passed")


if __name__ == "__main__":
    if sys.argv[0] == "-":
        probe(offline=sys.argv[1] == "offline")
    else:
        try:
            check_images()
        except (OSError, subprocess.TimeoutExpired):
            raise SystemExit("Docker CLI unavailable or timed out") from None
