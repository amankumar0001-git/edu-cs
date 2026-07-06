# Lattice — Data Rights & Privacy (developer reference)

> Closes **C4** in [`AUDIT_FINDINGS.md`](./AUDIT_FINDINGS.md). This is an engineering
> reference for the data-rights endpoints, not final legal copy — have counsel
> review the user-facing privacy policy (`src/pages/site/Privacy.tsx`) before launch.

## What we store per user

- **Account:** email, name (optional), password hash (local accounts only), OAuth
  linkage (provider + subject id), verification/active flags, timestamps.
- **Learning progress:** completed topics, weak topics, per-topic notes, quiz
  scores, topic status, spaced-repetition metadata, projects, last subject.

## Data export (right to access / portability)

`GET /api/v1/auth/me/export` (authenticated) returns a JSON document with the
account fields and the full progress record. Users can pull their complete data
at any time.

## Account deletion (right to erasure)

`DELETE /api/v1/auth/me` (authenticated; password accounts must re-enter their
password) **soft-deletes** the account:

1. `deleted_at` is stamped and `is_active` is set to false → the account can no
   longer authenticate immediately.
2. All refresh tokens are revoked → every device is logged out.
3. After a **30-day grace window** the row and its cascaded data
   (`user_progress`, `refresh_token`, `email_token`, `oauth_exchange_code` — all
   `ON DELETE CASCADE`) are **hard-purged**.

### Grace window + hard purge (operational TODO)

The soft-delete ships now. The scheduled hard-purge is **not yet automated** —
add a job that runs:

```sql
DELETE FROM "user" WHERE deleted_at IS NOT NULL AND deleted_at < now() - interval '30 days';
```

Wire it as a cron (see `docs/OPERATIONS.md`) or a small management command. Until
then, run it manually on a schedule. Undelete during the grace window = clear
`deleted_at` and set `is_active = true`.

## Retention

- Single-use email tokens (`email_token`) and OAuth exchange codes expire quickly;
  purge expired rows periodically (`crud.email_token.purge_expired`,
  `crud.oauth_exchange.purge_expired`).
- Access logs carry a request-id but no request bodies.
