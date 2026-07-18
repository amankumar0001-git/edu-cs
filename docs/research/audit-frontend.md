# Lattice Frontend Architecture + UI/UX Audit

**Scope:** `src/` (pages, components, ui, admin, context, hooks, lib, curriculum, pwa, routes.tsx, index.css, api.ts) — ~10,300 LoC across 120 files.
**Date:** 2026-07-18. All file paths relative to `c:/Users/Itgeeks/Desktop/Aman Kumar/edu-cs/src/`.

---

## 1. Information Architecture

### 1.1 Route map (routes.tsx:92–152)

| Route | Component | Purpose |
|---|---|---|
| `/` | `LandingOrRedirect` (routes.tsx:78–90) | Marketing landing; authed users redirected to `/app/dashboard` |
| `/about /help /contact /privacy /terms` | site pages under `PublicLayout` | Institutional prose (`ProsePage` wrapper) |
| `/login /signup /auth/callback /forgot-password /reset-password` | auth pages, full-screen, no shell (routes.tsx:107–111) | Email+password, Google OAuth, guest mode |
| `/app` → `/app/dashboard` | `DashboardPage` | Hero progress %, continue/next-up card, recommendations, per-track tiles |
| `/app/plan` | `PlanPage` | `ProfileEditor` + `StudyPlanner` weekly blocks |
| `/app/curriculum` (+ `:slug` child) | `CurriculumPage` + `SubjectDrawerRoute` | Track-filtered subject grid or dependency graph; slide-over subject detail |
| `/app/revise` | `RevisePage` | Spaced-repetition + weak-topic flashcard session |
| `/app/projects` | `ProjectsPage` | Idea → Building → Shipped portfolio tracker |
| `/app/insights` | `InsightsPage` | Streak, heatmap, status breakdown, per-track mastery |
| `/app/admin`, `/app/admin/subjects/:slug` | admin CMS behind `AdminRoute` | Content editing with optimistic concurrency |
| `*` | `NotFound` (public), redirect to dashboard (in-app, routes.tsx:148) | |

### 1.2 What works

- **Every view is a real, code-split route.** All pages are `React.lazy` (routes.tsx:16–63) with a `PageSkeleton` Suspense fallback (routes.tsx:93), so the landing page doesn't ship the motion runtime or the drawer.
- **Drawer-as-route.** `/app/curriculum/:slug` renders `SubjectDrawerRoute` in an `<Outlet/>` inside `CurriculumPage` (CurriculumPage.tsx:58–60), so subjects are deep-linkable/bookmarkable and the explorer's track filter + search survive open/close. This is a genuinely good pattern.
- **Provider lifetime is correct.** `AppDataProvider` is keyed by user id and mounted as the `/app` parent (routes.tsx:68–75, 115–122), so sync timers and the hydrate gate survive intra-app navigation but reset cleanly on account switch.
- **Navigation is legible.** `PrimaryNav` gives each of the 6 tabs an icon + mono-uppercase microcopy ("Weak areas & spaced review", PrimaryNav.tsx:5–12) — good wayfinding.

### 1.3 Friction points

1. **Three competing "what should I do next?" surfaces.** Dashboard's `RecommendationsCard`, Plan's `StudyPlanner`, and Insights all answer the same question with different algorithms (`recommend.ts`, `planner.ts`, `insights.ts`). A daily returner has to decide which advisor to trust. There is no unified "today" queue — Plan is weekly, Revise is separate, quizzes live inside the drawer. This dilutes the daily-return loop (see §4.2).
2. **No first-run route.** A brand-new user lands on `/app/dashboard` with a 0% hero. The learner profile (goal / weekly hours / level / exam mode) that drives the planner and recommendations silently defaults to `placements / 12h / steady` (AppDataContext.tsx:33–39) and is only discoverable if the user visits `/app/plan`. There is no onboarding wizard, no goal capture at signup, no product tour.
3. **View state not in the URL.** The Curriculum List/Graph toggle is ephemeral `useState` (CurriculumPage.tsx:18) — lost on reload, back button, and unshareable. Same for the explorer's track filter and search query (CurriculumExplorer.tsx:19–20).
4. **Mislabeled CTA.** Landing's secondary hero button "Explore the roadmap" links to `/login` (Landing.tsx:98–103). A prospective user expecting a public curriculum preview hits an auth wall. Given curriculum reads are already public/unauthenticated (curriculum/api.ts:10–18), a public read-only roadmap page is low-hanging fruit both for conversion and SEO.
5. **No global search / command palette.** Search exists only inside the Curriculum page (CurriculumExplorer.tsx:73–82). "Jump to subject / start quiz / open revision" from anywhere (⌘K) is missing and would fit the Technical Luxe identity perfectly.
6. **Admin is reachable only from a menu item** (AccountMenu.tsx:120–129) with no breadcrumb back from the edit page other than a back arrow — fine for now, but the admin area shares the learner nav, which will confuse as the CMS grows.

---

## 2. Design System Inventory

### 2.1 Tokens (index.css) — excellent

- **Full semantic CSS-variable palette** with light (`:root`, index.css:19–66) and dark (`.dark`, 68–106) values: surfaces (`--surface/--card/--elevated/--muted`), 3-step ink ramp, 2-step borders, accent + `--accent-2` violet, inverse `--contrast`, always-dark `--panel`, focus `--ring`, atmosphere (`--grid-dot/--glow-a/--glow-b`), and 3 elevation shadows. Mapped to Tailwind v4 utilities via `@theme inline` (108–127).
- **Typography stack** is exactly the brief: Geist body, Sora display on `h1–h3` with −0.02em tracking, JetBrains Mono (129–150), self-hosted via `@fontsource-variable` (main.tsx:17–19). No Inter, no generic blue anywhere in tokens.
- **Signature utilities:** `.app-backdrop` (fixed dot-grid + corner glows, 187–197), `.shadow-card/pop/glow`, `.text-gradient`, `.rule-fade`, `.animate-rise/shimmer` — with a `prefers-reduced-motion` block that disables them (261–269). Custom thin scrollbars (155–173). This is a real design language, consistently executed.

### 2.2 Primitives (`ui/`) — thin

Seven primitives exist and are well-made: `Button` (5 variants × 2 sizes + `loading`, Button.tsx:5–47), `Input/Textarea` (label + labelAction + error, Input.tsx), `Card`, `Badge` (5 tones), `ProgressBar` (a11y-complete, ProgressBar.tsx:22–31), `Skeleton/SkeletonText`, `Alert` (4 tones, role switches on tone, Alert.tsx:25–33), plus `cn`.

**Missing primitives (each currently hand-rolled repeatedly):**

| Missing | Evidence of duplication |
|---|---|
| **Modal / Drawer shell** | `SubjectDrawer` (SubjectDrawer.tsx:96–115), `QuizSession` (QuizSession.tsx:103–125), `GuestUpgradeModal` (GuestUpgradeModal.tsx:53–77) each re-implement backdrop, panel motion, stopPropagation. (The shared `useModalA11y` hook is great — the *chrome* just needs the same treatment.) |
| **Toast system** | `UpdateToast` (UpdateToast.tsx:19–43) and `VerificationNotice` (VerificationNotice.tsx:47–70) are one-off fixed-position pills; there's no queue, no API for pages to announce "Saved" / "Added to revision". `window.confirm` is used for the destructive progress reset (AccountMenu.tsx:134) — the single most off-brand moment in the app. |
| **Menu / Popover** | `AccountMenu` hand-rolls outside-click + Escape (AccountMenu.tsx:28–43); `TopicStatusControl` uses a **CSS-hover-only menu** (`group-hover:visible`, TopicStatusControl.tsx:36) that is unreachable on touch devices — mobile users can only cycle statuses blindly. |
| **Segmented control / Tabs** | Re-derived 3×: List/Graph toggle (CurriculumPage.tsx:23–41), `ProjectStatusControl` (ProjectTracker.tsx:29–49), `Pills` in ProfileEditor (ProfileEditor.tsx:18–44). |
| **EmptyState** | Dashed-border empty cards duplicated in RevisePage.tsx:118–135 and ProjectsPage.tsx:72–87 (same anatomy: icon chip, display heading, muted copy, CTA). |
| **Eyebrow/SectionLabel** | The mono-uppercase micro-label is the brand's signature and appears **63 times** as raw class strings with **seven different tracking values** (0.06–0.22em) and sizes from 9px to 13px (e.g. Dashboard.tsx:106 vs StudyPlanner.tsx:12 vs PrimaryNav.tsx:41). One `<Eyebrow size>` component would lock this in. |
| **Tooltip** | Relies on `title=` attributes (DependencyGraph.tsx:168, ActivityHeatmap.tsx:34) — invisible on touch, unstyled on desktop. |
| **Spinner** | `Loader2 animate-spin` is repeated in ~10 files rather than one `<Spinner/>`. |

### 2.3 Inconsistencies

- **Button adoption is ~38%.** 14 `<Button>` usages vs 23 hand-rolled pill buttons that re-derive the exact `bg-contrast … hover:bg-accent hover:text-accent-fg hover:shadow-glow` recipe (RevisePage.tsx:129–131, RevisionSession.tsx:44–49, QuizSession.tsx:145/202, Landing.tsx:92–97, ProjectsPage.tsx:81–84…). Any future brand tweak now requires 23 edits.
- **`GuestUpgradeModal` re-declares `inputClass` locally** (GuestUpgradeModal.tsx:8–9) instead of importing the exported `fieldControl` from ui/Input.tsx:6 — they've already drifted (no `aria-invalid`/error wiring).
- **Raw palette colors instead of semantic tokens** for status: emerald/amber/red/blue classes are sprinkled through Dashboard.tsx:18–24, InsightsPage.tsx:24–29, CurriculumExplorer.tsx:113–119, QuizSession.tsx:173–179, each with hand-paired dark variants. There are no `--success/--warning/--danger` tokens, so dark-mode pairs are re-invented at each site (and occasionally missed).
- **Off-brand blue fallback:** ProfileEditor's range input uses `accent-[var(--accent,#2563eb)]` (ProfileEditor.tsx:96) — a generic-blue fallback that violates the explicit "no generic blue" rule, and the var reference means the styled accent works only by luck of custom-property resolution.
- **Motion tokens are per-file.** The house easing `[0.22, 1, 0.36, 1]` and stagger timings are re-declared in Dashboard.tsx:73, InsightsPage.tsx:53, index.css:232 — no shared `motionTokens` module.
- **`VerificationNotice` pill has no background** — `fixed … rounded-full border px-4 py-2 … shadow-lg backdrop-blur` (VerificationNotice.tsx:49–52) with no `bg-*` and no border color token; it renders as translucent text floating over content, plus a redundant `style={{left:0,right:0}}`. Visible polish bug on a first-impression moment (email verification).
- **`UpdateToast` uses a literal `✕` character** (UpdateToast.tsx:39) instead of the `X` lucide icon used everywhere else.

**Maturity rating: 6.5/10** — token layer and brand language are top-decile; primitive coverage and adoption are the gap. The system is a *palette*, not yet a *kit*.

---

## 3. Component Architecture

### 3.1 State management — sophisticated, but one god-provider

- `AuthContext` (144 lines) is clean: bootstrap from tokens, auth-lost handler wired to the fetch layer (AuthContext.tsx:73–79), network-blip tolerance on `fetchMe` failure (53–64).
- `AppDataContext.tsx` is **767 lines** and owns nine `usePersistentState` mirrors, hydrate-with-merge, debounced cloud save, optimistic-concurrency 409 recovery, tab-hide flush, online-recovery, activity-log pruning, SR grading rules, PWA install state, and six context providers (AppDataContext.tsx:159–690). The context *split* (Curriculum/Progress/Actions/Store/Sync/Install + `useProgressSelector` over `useSyncExternalStore`, 721–742) is genuinely advanced React and solves the re-render problem correctly (Header reads only sync/install, Header.tsx:10–15). But the **sync/merge engine deserves extraction** into a `lib/progressSync.ts` with its own tests — right now business rules like "grade `again` demotes mastered→revised" (339–362) and merge semantics (436–477) live in a component file, and `AppDataContext.test.tsx` is only 99 lines.
- **Selector adoption is low:** 6 call sites use the full `useProgress()` snapshot vs 3 using `useProgressSelector`. `DashboardPage` destructures 7 fields from the full snapshot (DashboardPage.tsx:13) so it re-renders on note keystrokes anyway.

### 3.2 Data fetching (`api.ts`, `curriculum/api.ts`)

- Hand-rolled fetch with a **single-flight refresh** and a **session epoch** that prevents an in-flight refresh from resurrecting a logged-out session (api.ts:75, 146–196) — production-grade auth plumbing. Typed `ApiError` carries status + body (115–123).
- **No cache layer.** Every drawer open refetches the subject (SubjectDrawer.tsx:71–85); RevisePage fetches N subject details on every session build (RevisePage.tsx:57–60). A tiny in-memory cache (or TanStack Query) would make drawer opens instant and enable offline reads.
- **Dead API surface:** `patchProgress` (api.ts:333–340) — the field-level merge endpoint built to stop concurrent-tab clobbering — has **zero callers**; the app always POSTs the whole snapshot (AppDataContext.tsx:496–529). Quiz results and revision grades are exactly the granular writes it was designed for.
- **Client never uses quiz parameters:** `generateQuiz` supports `topics`/`difficulty` (api.ts:364–369) but the only caller passes `{subject, count: 5}` (QuizSession.tsx:56) — so weak-topic-targeted quizzes are backend-ready, frontend-unbuilt.
- **Error-body parsing is duplicated fragile regex** — `parseAiErrorMessage` (AiTutorPanel.tsx:13–29) and `parseError` (QuizSession.tsx:12–24) both re-parse `"API error 429: {json}"` from `err.message`. `ApiError` already has `.body`; add `ApiError.detail()` once.
- `curriculum/api.ts` throws bare `Error` (not `ApiError`), so curriculum failures can't be branched on status (curriculum/api.ts:5–8).

### 3.3 Loading / error / empty handling — above average, uneven at edges

- Route-level: `PageSkeleton` shimmer grid (PageSkeleton.tsx:10–25); app-shell error card with retry (AppLayout.tsx:27–33 — though "retry" is a full `window.location.reload()`).
- Empty states are designed, not defaulted: Revise (RevisePage.tsx:118–135), Projects (ProjectsPage.tsx:72–87), explorer no-match (CurriculumExplorer.tsx:85–89).
- Weak edges: SubjectDrawer's load state is a bare spinner then a two-line error with no retry (SubjectDrawer.tsx:116–128) — the highest-traffic surface deserves a skeleton mirroring its header/chapter anatomy; graph-load failure has no retry (CurriculumPage.tsx:48–51); `RevisePage` silently drops subjects whose detail fetch fails (`.catch(() => null)`, RevisePage.tsx:59).
- `ErrorBoundary` is a single top-level catch-all (main.tsx:28); a per-route boundary would keep the shell alive when one page throws.

### 3.4 Tech debt & sizes

- No oversized page components — largest are Landing (238) and QuizSession (235); the M1 decomposition of SubjectDrawer into `subject/*` sub-components worked well.
- **Prop-drilling residue:** `SubjectDrawer` accepts 13 props all sourced from context by `SubjectDrawerRoute` (SubjectDrawerRoute.tsx:26–40), while sibling `QuizSession` reads context directly (QuizSession.tsx:34). Pick one convention; the pass-through wrapper adds friction for every new capability.
- `ProjectsPage` defines `ProjectRow` **inside** the page component (ProjectsPage.tsx:43–58) — remounts every render, loses focus/animation state.
- `Dashboard` recomputes `bySlug` locally (Dashboard.tsx:37–41) although `useCurriculum()` already provides it (AppDataContext.tsx:230–234), and has two `eslint-disable react-hooks/exhaustive-deps` suppressions (Dashboard.tsx:57, CurriculumExplorer.tsx:36) hiding real dependency lies (`bySlug`, `matches`).

---

## 4. UX Gaps by Journey

### 4.1 First-run / onboarding — the biggest gap
No goal capture, no placement ("what do you already know?"), no tour. The prerequisite lattice — the product's core differentiator — is only discoverable via a secondary Graph toggle. A 3-step onboarding (goal + hours → optional "mark what you know" bulk-import → land on Next Up) would make the planner/recommendations correct from minute one instead of defaulting to `placements/12h` (AppDataContext.tsx:33–39). The guest path (Login.tsx:46–56) is excellent — extend it: guests should be droppable into onboarding *without seeing the login page at all* from the landing CTA.

### 4.2 Daily-return loop — informative, not habit-forming
Streak chip (Dashboard.tsx:100–104) and heatmap exist, but nothing *pulls* the user: no "Today: 2 reviews due + continue DS&A (~40 min)" composite session, no notifications (PWA has no push), no streak-at-risk nudge. `RecommendationsCard` items are a list, not a single primary action. The pieces (planner, SR due-dates via `dueTopicKeys`, weak flags) all exist in the domain layer — this is a composition gap, not a data gap.

### 4.3 Study session flow
The drawer is a strong reference doc (chapters, resources, chips, notes, projects) but treats studying as *bookkeeping*: the primary interactions are status pills and a "Mark all topics complete" button (SubjectDrawer.tsx:156–178). There's no session framing (start → study topics → auto-suggest quiz → done), no "next topic" progression, and completing a subject produces no moment of celebration (the explorer card just turns green, CurriculumExplorer.tsx:113–119). For a premium feel, subject completion should be an *event* (confetti-restraint optional; at minimum a distinct completion state + unlocked-subjects reveal).

### 4.4 AI tutor — utilitarian, undersells the marketing
`AiTutorPanel` is a one-shot Q&A: a single `answer` replaces the previous (AiTutorPanel.tsx:33), no conversation history, no streaming (full-response wait behind a spinner), context is just a `"Subject → Topic"` string (line 44), and it's buried behind a per-topic "Ask the AI tutor" link that closes when another topic's panel opens (ChapterList.tsx:36, aiTopic single-slot). Quota state is invisible until a 429 error string surfaces. The landing page promises "AI tutor in context ... on every subject" (Landing.tsx:66) — the current widget will read as a demo to paying users. Minimum bar: threaded chat with history per topic, streamed tokens, quota meter, and answers that can cite the topic's notes/resources.

### 4.5 Quiz
Flow and result screens are polished (QuizSession.tsx:151–231), but a failed quiz flags **every topic in the subject** as weak (`addWeakTopics(topicIds)`, QuizSession.tsx:97–100) — a blunt instrument that floods the revision queue; the API supports per-topic and difficulty targeting the client never uses (§3.2). Quiz history is stored (`quizScores`) but surfaced only as a single average in Insights (InsightsPage.tsx:158–165).

### 4.6 Planner
`StudyPlanner` renders a static ordered list (StudyPlanner.tsx:33–63). No block check-off, no plan-vs-actual reconciliation with the activity log, no notion of *this week's* completion. Exam-crunch mode with days-to-exam badge (StudyPlanner.tsx:19–23) is a nice differentiator worth building on.

### 4.7 Progress review (Insights)
Solid layer: stat tiles, indigo heatmap matching the accent (ActivityHeatmap.tsx:4–10), status stacked bar. Gaps: heatmap counts undifferentiated "actions" (`markTouched` increments, AppDataContext.tsx:213–222) rather than time or topics; no weekly trend; no export/share (shareable progress cards are a growth loop for this audience).

### 4.8 Mobile
- Horizontal-scroll pill nav works but a bottom tab bar is the premium mobile pattern for a 6-destination app; the current nav is two text rows tall (PrimaryNav.tsx:25–47) eating vertical space.
- **TopicStatusControl's hover menu is dead on touch** (TopicStatusControl.tsx:36) — the core progress interaction degrades to blind cycling.
- DependencyGraph supports wheel-zoom and pointer-pan (DependencyGraph.tsx:66–83, 85–100) but **no pinch-zoom** (single-pointer pan only) — the graph is effectively zoom-locked on phones.
- Drawer is full-screen `max-w-2xl` — fine; quiz modal at `max-h-[85vh]` — fine.

### 4.9 Offline / PWA
Service worker: per-build cache version, app-shell precache, **strict /api bypass** (service-worker.js:39–43 — correct per the documented gotcha), network-first navigations, stale-while-revalidate assets. Update toast + install button are wired. Two gaps:
1. **Offline app is broken by design**: with `/api/` never cached and no client-side curriculum persistence, an offline launch shows "Couldn't load your roadmap" (AppLayout.tsx:27–33). The Help page promises "works offline for content you've already viewed" (Help.tsx:36–38) — currently false for anything from the API. Fix without touching the SW: persist last-good `tracks`/`graph`/subject details in localStorage/IDB at the app layer (progress already does this via `usePersistentState`).
2. Sync status is well-signaled ("Retry sync" pill, Header.tsx:38–52), but there's no explanation surface for *what* didn't sync.

---

## 5. Strengths Worth Preserving

1. **The token architecture** (index.css:19–133) — semantic, dual-theme, Tailwind-v4-native. Any component work should build on it, never inline hexes.
2. **The Technical Luxe signature moves**: always-dark `--panel` showcase bands used consistently across Dashboard hero (Dashboard.tsx:84–127), AuthLayout brand panel, SubjectDrawerHeader, and Landing CTA; mono-uppercase eyebrows; dot-grid + glow atmosphere; indigo→violet gradients on progress fills (ProgressBar.tsx:36).
3. **Motion discipline**: orchestrated stagger reveals that all honor `useReducedMotion` (Dashboard.tsx:64–78, SubjectDrawer.tsx:110–113, InsightsPage.tsx:44–54) plus the CSS reduced-motion block (index.css:261–269).
4. **Accessibility floor is unusually high** for this stage: `useModalA11y` (focus trap, restore, scroll lock, Escape — useModalA11y.ts), `aria-pressed`/`aria-expanded` throughout, `aria-live` sync badge (Header.tsx:48), `role="status"` loaders, `:focus-visible` ring token, `safeHref` sanitization for external resource links (ResourceRow.tsx:9).
5. **Data-safety engineering**: hydrate-before-save gate with touched-merge semantics (AppDataContext.tsx:186–199, 436–477), optimistic concurrency + 409 re-hydrate (496–529), tab-hide flush, session-epoch token refresh (api.ts:75–100) — this is the invisible quality that makes "your progress is safe" true.
6. **Route/code-splitting discipline** and the drawer-as-route pattern (§1.2).
7. **Domain layer is separated and tested**: `planner.ts`, `recommend.ts`, `insights.ts`, `spacedRepetition.ts`, `graphLayout.ts` are pure modules with co-located tests — UI can be rebuilt without touching logic.

---

## 6. Prioritized Recommendations

**P0 — product-defining**
1. Build onboarding (goal/hours capture + "mark what you know" + land on Next Up) — makes existing planner/recommendation engines correct from day one.
2. Unify the daily loop into one "Today" session on the dashboard composing due reviews + planner block + quiz suggestion; single primary CTA.
3. Upgrade the AI tutor to streamed, threaded chat with visible quota — it's the headline feature and currently the least premium surface.

**P1 — design-system consolidation**
4. Add the missing primitives (Modal/Drawer shell, Toast queue + ConfirmDialog to kill `window.confirm`, Menu/Popover with touch support, SegmentedControl, EmptyState, Eyebrow, Tooltip, Spinner) and migrate the 23 hand-rolled pill buttons to `<Button>`.
5. Introduce semantic status tokens (`--success/--warning/--danger` + soft variants) and replace raw emerald/amber/red pairs.
6. Fix visible polish bugs: `VerificationNotice` missing background (VerificationNotice.tsx:49), ProfileEditor blue fallback (ProfileEditor.tsx:96), `✕` glyph in UpdateToast, touch-dead status menu.

**P2 — architecture hygiene**
7. Extract the sync/merge engine from `AppDataContext.tsx` into a tested lib module; adopt `patchProgress` for granular writes (quiz, grade) it was built for.
8. Add a small subject-detail cache + persist last-good curriculum for genuine offline; per-route error boundaries; centralize `ApiError.detail()` parsing.
9. Put curriculum view mode/filter/search in URL params; pass `topics`/`difficulty` to `generateQuiz` and flag only missed topics weak.

**P3 — growth surface**
10. Public read-only roadmap page at the "Explore the roadmap" CTA; shareable progress cards from Insights; bottom tab bar on mobile.
