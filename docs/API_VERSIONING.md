# API Versioning & Sunset Strategy

> **Status:** Active — v1 only (August 2026)
> **Owner:** Backend Engineering

---

## Current State

All public endpoints live under `/api/v1/`. There is no v2 yet.
The OpenAPI schema is available at `/openapi.json` (gated in production — see L10).

---

## Versioning Approach

### URL-Path Versioning

Lattice uses **URL-path versioning** (`/api/v1/`, `/api/v2/`, …). This is the
industry-standard choice for REST APIs because:

- Easy to route at the reverse-proxy (nginx/Caddy) level
- Simple for clients to upgrade incrementally (change base URL only)
- Makes breaking changes explicit and visible in logs, analytics, and error reports
- No content-negotiation complexity (vs. header-based versioning)

### What Counts as a Breaking Change

| Change | Breaking? | Action |
|---|:---:|---|
| Remove a field from a response | Yes | New version |
| Change a field's type | Yes | New version |
| Remove an endpoint | Yes | Deprecate first, then new version |
| Change authentication scheme | Yes | New version |
| Add a required request field | Yes | New version |
| Add an optional request field | No | Roll out freely |
| Add a field to a response | No | Roll out freely |
| Add a new endpoint | No | Roll out freely |
| Improve error messages | No | Roll out freely |
| Change default values | Yes | New version |

---

## Version Lifecycle

CURRENT -> DEPRECATED -> SUNSET

| Stage | Meaning | SLA |
|---|---|---|
| CURRENT | Fully supported, receives all features and fixes | -- |
| DEPRECATED | Supported but no new features; Sunset + Deprecation headers present | 6+ months |
| SUNSET | Endpoint removed; returns HTTP 410 Gone with Link to migration guide | -- |

### Response Headers During Deprecation

```
Deprecation: "2026-01-01"
Sunset: "2026-07-01"
Link: <https://api.latticeedu.app/docs/v1-migration>; rel="deprecation"
```

The Deprecation and Sunset values follow RFC 8594.

---

## Adding a New API Version (v2)

1. Create `backend/app/api/v2/` -- copy `v1/api.py` as the starting point.
2. Register the new router in `app/main.py`:

```python
app.include_router(v2_router, prefix="/api/v2")
```

3. Mark v1 as DEPRECATED using a FastAPI middleware that injects response headers:

```python
# app/middleware/deprecation.py
async def v1_deprecation_header(request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/v1"):
        response.headers["Deprecation"] = '"2026-08-01"'
        response.headers["Sunset"] = '"2027-02-01"'
    return response
```

4. Communicate to consumers (see below).
5. After the sunset date, return HTTP 410 Gone and remove the routes.

---

## Consumer Communication

The primary consumer of the API is the Lattice frontend (same repo). Changes
follow this process:

1. Frontend and backend ship together -- no versioning ceremony needed for
   additive changes.
2. Breaking changes require:
   - A feature branch that updates both the backend v2 routes AND the
     frontend API client before the PR is merged.
   - A migration note in CHANGELOG.md.
3. External consumers (future: third-party integrations, mobile apps):
   - Will be notified via email at least 60 days before sunset.
   - Migration guides published at /docs/migration/v{n}-to-v{n+1}.

---

## Internal Conventions

### Route Naming

- Use kebab-case nouns for resources: /subjects, /refresh-tokens
- Avoid verbs in path segments; use HTTP methods instead
- Pagination via ?limit= + ?cursor= (not ?page= -- cursors are stable)

### Error Shape

All errors follow this envelope (enforced by the exception handlers in main.py):

```json
{
  "detail": "Human-readable message or array of validation errors"
}
```

### Sunset of v1 (Planned)

No sunset date is set. v1 will be deprecated ONLY when v2 is in production
and the frontend has been fully migrated. At that point a 6-month deprecation
window will begin.

---

## Related Documents

- OPERATIONS.md -- deployment, rollback, DB migrations
- AUDIT_FINDINGS.md -- original security and quality audit
- REMAINING_WORK.md -- live backlog tracker
