# Lattice — Remaining Work (audit remediation tracker)

Living checklist of what's left from [`AUDIT_FINDINGS.md`](./AUDIT_FINDINGS.md) +
[`IMPROVEMENT_PLAN.md`](./IMPROVEMENT_PLAN.md). Check items off as they ship.

## Done ✅
- **Criticals:** C1 (OAuth allow-list), C2 (backup + restore SOP¹), C3 (password reset),
  C4 (account deletion² + data export).
- **Highs:** H1 (context split), H2 (body caps), H3 (AI quotas), H4 (Sentry¹),
  H5 (security headers), H6 (CI gates), H7 (code-splitting), H8 (test foundation³),
  H9 (progress concurrency), H10 (non-root nginx), H11 (content admin API), H12 (email verify¹).
- **Mediums:** M1 (SubjectDrawer split), M2 (design system), M3 (skeletons),
  M11 (is_superuser enforced), M12 (admin path), M14 (content versioning),
  M21 (rotation SOP²), M26 (playwright hygiene), M27 (docs port), M28 (brand).

¹ inert until you supply creds · ² has an un-automated follow-up · ³ foundation only

## Needs your action (external / manual) 🔧
- [ ] **C2** — provide an rclone off-site target; run the restore drill (`OPERATIONS.md`).
- [ ] **H4** — set `SENTRY_DSN` / `VITE_SENTRY_DSN`.
- [ ] **C3/H12** — set `EMAIL_*` (Resend/Postmark/SES SMTP) so mail sends.
- [ ] **C4** — automate the 30-day hard-purge cron.
- [ ] **M21** — write the dual-secret rotation code (SOP is documented).

## Mediums remaining 🟡
Quick wins first:
- [ ] **M8** — sync → async auth handlers (`register/login/refresh/logout/upgrade`).
- [ ] **M15** — remove unused `annotated-doc` dep.
- [ ] **M5** — self-host Inter + JetBrains Mono (`@fontsource/*`), drop the Google Fonts CDN.
- [ ] **M16** — non-strict TS → enable `strict` / `noUnusedLocals` / `noFallthroughCasesInSwitch`.
- [ ] **M9** — wrap `upgrade_guest`'s two CRUD calls in a transaction.
- [ ] **M19** — extract magic numbers (retry/debounce ms) to named constants.
- [ ] **M20** — `beforeunload` flush for pending progress.
- [ ] **M10** — document an API-versioning / sunset strategy.

Larger:
- [ ] **M7** — search endpoint (Postgres TSVECTOR + GIN).
- [ ] **M13** — feature flags (table + `/config/flags` + `useFlag`).
- [ ] **M18** — E2E in CI (Playwright journeys). *(overlaps H8)*
- [ ] **M4** — audit/trim `motion` bundle weight.
- [ ] **M6** — image optimization (WebP/AVIF, lazy/decoding/dims).
- [ ] **M17** — burn down the ~90-error mypy baseline, then make mypy CI-blocking.
- [ ] **M22** — BYOK AI (Azure/Bedrock).
- [ ] **M23** — structured business events stream.
- [ ] **M24** — OpenTelemetry / Prometheus metrics.
- [ ] **M25** — i18n framework.

## Lows remaining 🟢
- [ ] L1 move root PNGs → `docs/screenshots/`
- [ ] L2 `Markdown.tsx` — headings/blockquotes/tables/code fences
- [ ] L3 breadcrumbs on `/app/curriculum/:slug`
- [ ] L4 ⌘K command palette
- [ ] L5 keyboard shortcuts (`?`, `/`, `g d`, `g c`)
- [ ] L6 verify `robots.txt`
- [ ] L7 release automation + version tags
- [ ] L8 `CHANGELOG.md`
- [ ] L9 `CONTRIBUTING.md`
- [ ] L10 gate OpenAPI (`/openapi.json`) in prod
- [ ] L11 tune `WEB_CONCURRENCY` (`2 × CPU + 1`)
- [ ] L12 confirm `LICENSE` present
- [ ] L13 remove two `as any` casts in `AiTutorPanel.tsx`
- [ ] L14 comment the `exhaustive-deps` disable in `AppDataContext`
- [ ] L15 document iOS `beforeinstallprompt` behavior

## Deferred sub-items from shipped work
- [ ] **H11** — WYSIWYG admin editing UI (API + versioning already shipped).
- [ ] **H8** — deepen component tests (RTL + ~15 tests exist; coverage climbing).
- [ ] Curriculum expand-state persistence (ChapterList isolates it).
- [ ] React Query (deliberately skipped — sync layer is proven).

## Phase 2+ product roadmap (differentiators, not audit fixes)
See `IMPROVEMENT_PLAN.md`. Phase 2: dependency-graph viz, streak/heatmap, AI
streaming + cited answers, search + ⌘K, feature flags, career-track pivot.
Phase 3: FSRS adaptive revision, study planner, Stripe billing, digest emails,
admin CMS UI, TWA. Phase 4: SSR/SEO, web-vitals, OTel, SOC 2 Type I. Phase 5
(enterprise): multi-tenant + RLS, SSO, SCIM, RBAC, audit log, LTI, SCORM, SOC 2 Type II.
