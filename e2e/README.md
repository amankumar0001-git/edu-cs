# Browser regression test

Use a clean source copy, a disposable database and a machine with no production credentials. This suite creates synthetic accounts, exercises account controls and intentionally changes connectivity. It never needs live Google, SMTP or Groq access.

1. Follow [the setup guide](../ENVIRONMENT_SETUP.md) for native local development. Set `ENVIRONMENT=test`, `FRONTEND_URL=http://127.0.0.1:3002` and `BACKEND_CORS_ORIGINS=http://127.0.0.1:3002` in the API process. Use an empty test database, run the seed and check commands and start the API on port 8010. Leave all provider credentials, monitoring DSNs and mail host unset.
2. In a second shell at the repository root, leave `VITE_API_BASE_URL` blank. Run `npm run build` and then `npm run preview -- --host 127.0.0.1`. Use the production bundle because offline assertions require the generated precache.
3. Confirm the preview proxies to the disposable API and that no hosted services are configured. In an isolated Python environment install `python -m pip install playwright==1.56.0` and `python -m playwright install chromium`. Alternatively set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to an existing local Chrome executable.
4. From the repository root in PowerShell run the following.

```powershell
$env:LATTICE_TEST_URL = "http://127.0.0.1:3002"
$env:LATTICE_TEST_DB = "disposable"
python e2e/student_journey.py
```

The runner reports the width and journey step. Exception output is restricted to locations and types because browser tool diagnostics can include form fields. The loopback check and operator flag guard against accidental invocation. They cannot validate the upstream database, so verify the target first.
