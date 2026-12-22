---
name: audit-remediation
description: Resolve a scoped Lattice readiness finding in an implementation run and verify the fix across its route, persistence and deployment boundaries.
---

# Audit remediation

1. Read the selected finding in `docs/AUDIT_REPORT.md` and its task in `docs/IMPLEMENTATION_PLAN.md`. Identify the affected caller, code path and test. Record the starting Git status and select the applicable scoped AGENTS.md. In an audit-only run, record the fix and its acceptance test in the plan.
2. State the expected behavior for the existing client, the invalid input case and any retry. Follow a write from the FastAPI router through dependency, Pydantic model and transaction. Use the authenticated principal for ownership. Check admin routes with an ordinary, inactive and privileged user. Exercise public auth routes against their intended public contract.
3. For async failures, set a deadline, bound retries and map upstream failure to a stable public error. Carry the request ID and keep student text and provider responses out of logs. For multi-step writes define one transaction and test rollback and concurrent access from independent sessions.
4. For an index change, record the query and its existing keys. Compare `EXPLAIN (ANALYZE, BUFFERS)` with representative synthetic data on disposable PostgreSQL. Check index creation locks, migration order, duplicates and compatibility with the prior application version. Ask before destructive migration.
5. For deployment drift, compare the lockfile install, Docker build, edge rewrites, deep-link handling and health probes on each supported path. Use a credential-free context. Preserve the current production contract during rollout.
6. Run the narrow regression then both affected workspace checks from root AGENTS.md. Record the observed outcome, remaining risks, and the finding/task status. Close a finding only when its acceptance evidence exists.
