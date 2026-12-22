# Lattice rollback and recovery

## Before promotion

1. Record the last working frontend, API image digests, routing configuration, Alembic revision, public asset version and operator responsible. Retain the matching build of both tiers. Do not archive local credentials in this repository.
2. Take an encrypted database snapshot with a restricted operator account. Verify its integrity and prove restoration to a **separate empty database**. Compare curriculum counts, constraints, user ownership, progress versions and sample synthetic exports. Keep the source read-only during a cutover.
3. From the release image run `python release.py --check`. Check for one migration head and review any pending DDL before running it. This upgrade adds no new Alembic revision. Do not run seed on an existing customized catalog as part of rollback. See [the operations runbook](docs/OPERATIONS.md).
4. Check the previous client against this API, including session expiration and conflicts. A web client predating protected sessions can put tokens back into web storage. Keep a known good cookie-capable pair or a static maintenance page available.

## If sign-in, lessons or writes regress

- Stop promotion. Preserve request IDs and sanitized counts, never headers, bodies, student exports or callback queries. Disable the affected optional provider at the host if necessary. Keep local practice available.
- Ask learners with unsynced changes to leave the tab open and export their work privately. Avoid clearing site data. Pause conflicting writes if data integrity is uncertain. Preserve both database and browser copies until reconciliation.
- Restore the last compatible API and frontend as a pair, including the same origin, proxy headers, signing configuration and cookie paths. Rebuild the service worker with a fresh asset version. Keep prior hashed chunks available during the change. Do not bulk-delete local storage or caches belonging to other sites or apps.
- If a signing key was exposed, do not restore it. Rotate it and invalidate affected sessions before reopening. An older API may not enforce family revocation. Do not roll back to weaker session handling just to recover availability.
- Verify readiness, a synthetic sign-in and renewal, guest reload, a versioned save, a second account's empty state and sign-out. Check error rates and repeated conflicts before resuming traffic.

## If data may have changed

Do not run a downgrade, in-place restore, truncate or reset. Obtain explicit operator approval for a recovery plan. Restore a verified snapshot to a separate target only, account for writes since the snapshot and replay approved changes including erasure requests. Require a second integrity check before switching traffic. Preserve the former target for the agreed recovery window with restricted access. No restore or production cutover was performed here.
