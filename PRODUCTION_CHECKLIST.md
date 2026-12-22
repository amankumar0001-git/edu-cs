# Lattice production checklist

**Release decision pending.** This is a local change set. No hosted rollout, live account use or provider activation has been performed.

## Identity and hosting

- [ ] Have the operator set the correct `ENVIRONMENT`, independent signing and state keys in the hosting secret store. Disable debug, development CORS origins, wildcard origin regexes and public API docs unless explicitly required. Verify startup rejects missing production secrets.
- [ ] Map the public HTTPS origin to the API through a trusted proxy. Preserve the browser host, secure cookie flags and multiple Set-Cookie headers. Overwrite untrusted forwarding headers. Restrict direct backend access. Test both successful and cancelled provider flows on a separate staging project using the [setup guide](ENVIRONMENT_SETUP.md).
- [ ] Confirm the Google consent screen, test audience, verified email, exact callback and the separate frontend return route. Check a password account with the same email is preserved. Confirm reset and verification email delivery without placing codes in links, analytics or logs.
- [ ] Review the Vercel API destination before creating previews. Keep staging disconnected from production. Test each direct SPA link, API route, TLS certificate, cache policy and cookie path through the actual edge. Disable access logging of query strings at every intermediary, including OAuth and historical recovery routes.
- [ ] Test restrictive CSP in report-only mode on navigation, font loading, OAuth, offline and diagnostic features. Promote only a compatible policy. Avoid collecting full CSP report URLs. Confirm HSTS scope, permissions, frame and MIME protections on success and error responses.

## Data and infrastructure

- [ ] Run migrations as a dedicated owner. Give the runtime role only schema usage, necessary row operations and sequence privileges. Deny schema creation and role management. Test least privilege with synthetic data. Keep PostgreSQL and Redis on private networks with TLS and scoped credentials. Do not use the local Compose credentials or unauthenticated Redis as production settings.
- [ ] Confirm one Alembic head, perform an approved backup and separate restore drill, reconcile changes, then run `python release.py --check` from the release image. Do not replace an existing course catalog with seed data. Check all four tracks and 29 subjects.
- [ ] Run the scheduler or equivalent maintenance worker. Verify revocation, old guest cleanup, email-code expiry and account deletion after the selected grace period. Decide the usage-counter retention window. Zero means no age-based pruning. Set `AI_USAGE_RETENTION_DAYS=30` only after approving a 30-day policy and checking backup retention.
- [ ] Review legacy history findings privately. Revoke any genuine exposed credentials at their issuer, replace them in the secret store, restart affected services, invalidate affected sessions and verify retirement. Preserve redacted evidence and obtain separate approval for any history rewrite. A clean working tree alone does not resolve historical exposure.
- [ ] Review dependency advisories for both lockfiles, base images and CI actions. Rebuild non-root images and exercise container startup, proxying, readiness, rate limits and recovery in staging. Pin reviewed digests before promotion.

## Student safety and acceptance

- [ ] Set a monitored support address, verify its delivery and have the operator review notices, age-appropriate consent, applicable requirements, processors, retention and backup erasure procedures. Confirm the displayed policy matches configured settings.
- [ ] Verify provider model availability, request budgets and account spending limits. Review provider retention and deletion options independently. If unavailable, leave AI disabled and confirm local examples and practice are usable.
- [ ] Check guest resume and clear, offline-to-online saves, two-account isolation, conflicting edits, explicit transfers, export, shared-device exit and deletion on disposable accounts. Include keyboard-only use, screen reader, reduced motion, small screen and zoom. Check a previously installed service worker after updating.
- [ ] Review [test evidence](TEST_RESULTS.md), address failures and re-run all release checks. Rehearse [rollback](ROLLBACK_PLAN.md) before approving traffic. Monitor aggregate request failures, OAuth returns, quota denials, conflicts and pending saves without logging student content.
