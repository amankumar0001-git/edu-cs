---
name: release-checker
description: Decide Lattice pre-merge and pre-release readiness from CI, compatibility, bundle, deployment, recovery and student launch evidence.
---

# Release checker

1. Identify the candidate SHA, previous release, target environment and changed contracts. Check scoped instructions, CI, the audit and the launch criteria in `docs/IMPLEMENTATION_PLAN.md`. Use only clean test or authorized staging services.
2. Run the root and backend commands in AGENTS.md, both production image builds, and the redacted Gitleaks job in CI. Verify the actual job conclusions on this SHA. Record findings by rule and sanitized path only. Treat unavailable or non-blocking required checks as open.
3. Upgrade disposable PostgreSQL from empty and from the last release with synthetic records. Exercise the previous client against the new API and verify progress, refresh, ownership, data export and the prior schema during the rollout window. Check lock time and a forward recovery path. Obtain approval before destructive changes.
4. Build the base and candidate with identical runtimes and `VITE_BUILD_ID`. Compare compressed entry, route chunks and largest assets against the last approved bundle budget. Open deep links directly on both hosting paths. Verify cache headers, the service-worker update and signed-out behavior. Exercise `/health`, `/readyz` and the planned edge `/api/health`; assert HTTP status, JSON content type and body.
5. Read the staging evidence for request and token reservations, SSE first event and cancellation, p95 non-AI requests, 5xx rate, signup-to-first-node time, opt-in public profile privacy, and the dated scratch restore. Record time window, sample size, failures and units. Use the formal thresholds in the plan. Do not infer production readiness from unit tests.
6. Check that the two environment examples, API compatibility notes, architecture and task statuses match the candidate. Return **GO** only when every required gate passes. Otherwise return **NO-GO** with each missing or failing gate, owner, evidence and rerun command. A release review does not authorize a deployment.
