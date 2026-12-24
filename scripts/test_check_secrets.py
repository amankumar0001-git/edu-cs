"""Isolated Git-index fixtures for check_secrets.py. No provider calls or real keys."""

import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

CHECKER = Path(__file__).resolve().with_name("check_secrets.py")
CANARY = b"only_a_synthetic_fixture_1234"


class IndexChecks(unittest.TestCase):
    def setUp(self):
        repository = tempfile.TemporaryDirectory()
        self.addCleanup(repository.cleanup)
        self.root = Path(repository.name)
        self.env = {key: os.environ[key] for key in ("PATH", "SystemRoot") if key in os.environ}
        self.env.update(GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull, HOME=str(self.root))
        self.git("init", "-q")

    def git(self, *args, data=b""):
        return subprocess.check_output(
            ["git", *args], cwd=self.root, input=data, env=self.env, stderr=subprocess.DEVNULL
        )

    def stage(self, path, data, mode="100644"):
        oid = self.git("hash-object", "-w", "--stdin", data=data).strip().decode()
        self.git("update-index", "--add", "--cacheinfo", mode, oid, path)

    def check(self, status):
        result = subprocess.run(
            [sys.executable, "-I", str(CHECKER)], cwd=self.root, capture_output=True, env=self.env
        )
        self.assertEqual(result.returncode, status)
        self.assertNotIn(CANARY, result.stdout + result.stderr)
        return result.stderr

    def test_forced_private_paths(self):
        paths = (
            ".env", "backend/.env.local", "dev.env", ".continue/config.yaml",
            "sub/.continue/settings.json", "client_secret_demo.apps.googleusercontent.com.json",
            "sub/application_default_credentials.json", "credentials.json", "keys/test.pem",
        )
        for path in paths:
            self.stage(path, b"")
        self.stage("trap/.env.example", b"../.env", mode="120000")
        self.assertEqual(self.check(1).count(b"forbidden"), len(paths) + 1)

    def test_generated_artifacts_cannot_be_force_added(self):
        paths = (
            ".playwright-mcp/page.yml", "e2e/playwright-report/index.html",
            "test-results/session.zip", "backend/.venv/Lib/module.py",
            "backend/venv/bin/python", "node_modules/example/package.json",
            "gitleaks-report.json", "reports/gitleaks.sarif",
        )
        for path in paths:
            self.stage(path, CANARY)
        self.assertEqual(self.check(1).count(b"forbidden"), len(paths))

    def test_template_sensitive_values(self):
        assignments = (
            b"GROQ_API_KEY=", b"export NVIDIA_API_KEY = ", b"# XAI_API_KEY=",
            b"GOOGLE_CLIENT_SECRET=", b"SESSION_SECRET_KEY=", b"POSTGRES_PASSWORD=",
            b"SMTP_PASSWORD=", b"GOOGLE_CLIENT_ID=", b"MY_TOKEN=", b"GROK_API_KEY=#",
        )
        data = b"\n".join(name + CANARY for name in assignments)
        self.stage("backend/.env.example", b"\xef\xbb\xbf" + data)
        self.assertEqual(self.check(1).count(b"sensitive example"), len(assignments))

    def test_empty_and_public_values(self):
        self.stage(
            ".env.example",
            b"GROQ_API_KEY=\nNVIDIA_API_KEY=''\nGOOGLE_CLIENT_SECRET=\"\"\n"
            b"FRONTEND_URL=http://localhost:3002\nGROQ_MODEL=example\nAI_DAILY_TOKEN_CAP=80\n",
        )
        self.check(0)

    def test_index_only_and_redaction(self):
        path = self.root / "example.py"
        for prefix in (b"gsk_", b"nvapi-", b"xai-"):
            key = prefix + CANARY
            self.stage(path.name, key)
            path.write_bytes(b"unstaged fix")
            self.assertIn(b"literal provider key", self.check(1))
            self.stage(path.name, b"clean")
            path.write_bytes(key)
            self.check(0)
        self.stage(".env.example", b"# " + key)
        self.assertIn(b"literal provider key", self.check(1))


if __name__ == "__main__":
    unittest.main()
