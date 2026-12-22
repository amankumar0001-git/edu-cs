# Implemented changes

The verified stack is React 19 and Vite in the root package with FastAPI, PostgreSQL and Alembic in `backend/`. Work builds on the existing staged changes. This report covers the subsequent local security and student experience work. [Test results](TEST_RESULTS.md) distinguish the checks that ran from those still outstanding.

## Sessions, identity and data access

- The browser requests a protected same-origin session. Renewal uses an HttpOnly cookie. The short-lived access token stays in memory. Known-origin checks gate browser session changes. Refresh families are checked for revocation. Legacy API clients retain a separate compatibility path. [Authentication architecture](AUTHENTICATION_ARCHITECTURE.md) explains the cookie scope, temporary hints, browser restart and logout limits.
- Local guest learning takes no server account. Normal sign-in leaves guest work separate. A guest can register using the transfer dialog and consent to moving a snapshot to the new account. Keeping this separate from Google sign-in avoids combining unrelated accounts.
- Account actions use the API identity. The UI offers export, reset and deletion with confirmation. The server verifies a password for password-based deletion and schedules final deletion after the grace period. [Data flow](PRIVACY_DATA_FLOW.md) covers offline storage, deletion and backups.

## API and progress

- The API caps request bytes, including streamed bodies, with a receive timeout. It filters validation failures, adds response privacy headers and limits permitted browser origins, methods and headers. See [request handling](backend/app/middleware/body_size.py) and [FastAPI setup](backend/app/main.py).
- [Write validation](backend/app/schemas/progress.py) bounds progress inputs separately from reading historical state. [Progress persistence](backend/app/crud/progress.py) serializes competing saves per user and compares server versions before applying edits. An old write can return a conflict. Reset preserves the version sequence.
- The database engine bounds connection use and hides parameters. The local database and API ports bind to loopback. Redis is private to the Compose network. Local Compose remains a development configuration. Production privilege separation and TLS need operator verification.

## Learning and privacy

- The homepage opens the first lesson. The subject route owns drawer visibility. A learner can try an example, check an answer and move to the next topic. A generated [offline catalog](src/curriculum/catalog.json) includes 29 subjects, 4 tracks and 817 topics. Regenerate with `python export_catalog.py` only against a clean seeded public curriculum, then review the output before committing it. Never export a live customized database to the browser bundle.
- Local practice works without the online model. Online tutoring sends a single question with server-selected lesson context. The provider receives no browser credential. The API bounds generation, reserves quota before a request and handles timeouts. The UI warns about personal information, offers clear and retry controls, and renders generated content as text. No paid request was used in testing.
- The [service worker](src/pwa/service-worker.js) uses a per-build public asset list and skips API traffic. The [browser error reporter](src/lib/errorReporting.ts) outputs fixed error categories. Recovery and verification emails separate codes from new links. Historical links may still arrive and infrastructure logs must redact their queries.

## Operations

- The nginx and Vercel configurations enforce basic frame, content-type and referrer controls while testing stricter resource policies in report-only mode. Hosting settings are outside the checkout.
- The backup script stages compressed output and verifies gzip before publishing it. Remote pruning is scoped to the database's archive naming pattern. Restore requires an explicit new database and stops on creation failure. No destructive migration or restore was run.
- See [local setup](ENVIRONMENT_SETUP.md), [release checks](PRODUCTION_CHECKLIST.md), [rollback](ROLLBACK_PLAN.md) and [the issue register](SECURITY_REVIEW.md).
