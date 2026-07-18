# Lattice — Premium Design Direction

**"Technical Luxe v2: The Instrument Panel for Mastery"**

Prepared 2026-07-18. Grounded in the frontend audit (`audit-frontend.md`) and direct source review of `src/index.css`, `src/ui/*`, `src/curriculum/Dashboard.tsx`, `PrimaryNav.tsx`, `DependencyGraph.tsx`, `AiTutorPanel.tsx`, and the route map in `routes.tsx`.

---

## 0. Design thesis

Lattice's existing language — graphite surfaces, electric indigo, Sora display over Geist, mono-uppercase eyebrows, dot-grid atmosphere, always-dark `--panel` showcase bands — is already distinctive and consistently executed. **We do not need a new language; we need to finish the sentence.** The evolution direction is:

> From a *palette* to an *instrument*. Lattice should feel like a precision tool for building a mind — closer to a flight computer or an observatory console than to an ed-tech app. Every number is set in mono, every state transition is earned, and the prerequisite lattice itself becomes the brand's hero object.

Three governing principles:

1. **The lattice is the brand.** The dependency graph is the one thing no competitor has as a first-class object. It should appear (in miniature, in full, as texture) at every level of the product: onboarding, dashboard, completion moments, the landing page, even the favicon/OG cards.
2. **Numbers are sacred.** Progress %, streaks, due counts, quota — all metrics render in JetBrains Mono with tabular figures. When a number changes, it changes visibly (counter roll, fill sweep). This is the "instrument" feel.
3. **Restraint is the luxury.** One primary CTA per screen. Motion only where state changes. Celebration reserved for genuinely rare events (subject mastery, track completion). No gradients on chrome — gradients live only inside showcase panels and progress fills, as today.

Hard constraints preserved from the current system (per MEMORY.md and the audit's "preserve" list): Geist + Sora + JetBrains Mono, no Inter, no generic blue, dual-theme semantic tokens, `useModalA11y`, reduced-motion discipline, always-dark `--panel`, drawer-as-route, `safeHref`, hydrate-before-save.

---

## 1. Design-token upgrade

The token layer in `index.css:19–133` is the strongest part of the system. The upgrade is **additive**: keep every existing token name and value semantics; add the missing tiers the audit exposed (status colors, typography scale, spacing rhythm, motion tokens, radius scale).

### 1.1 Graphite ramp (formalize the implicit scale)

Today surfaces are four ad-hoc stops (`--surface/--card/--elevated/--muted`). Keep those semantic names, but back them with a named 10-step graphite ramp so future components (charts, graph nodes, hover ladders) stop inventing tones:

```css
/* Graphite ramp — cool, slightly indigo-shifted neutral. OKLCH for perceptual evenness. */
--graphite-0:  #fafbfd;  /* lightest porcelain */
--graphite-1:  #f5f6f9;  /* = light --surface */
--graphite-2:  #eceef3;  /* = light --muted */
--graphite-3:  #d3d7e0;  /* = light --strong */
--graphite-4:  #8b93a1;  /* = light --ink-subtle */
--graphite-5:  #565d6b;  /* = light --ink-muted */
--graphite-6:  #2f3441;  /* = dark --strong */
--graphite-7:  #1a1d26;  /* = dark --muted */
--graphite-8:  #101218;  /* = dark --card */
--graphite-9:  #08090c;  /* = dark --surface */
--graphite-10: #0d0f15;  /* = --panel (both themes) */
```

Semantic tokens continue to be the only thing components touch; the ramp exists so *new* tokens (below) are derived, not invented.

### 1.2 Semantic status tokens (closes the audit's biggest color gap)

Raw `emerald/amber/red/blue` pairs are sprinkled through `Dashboard.tsx:18–24`, `InsightsPage.tsx`, `CurriculumExplorer.tsx`, `QuizSession.tsx` — each hand-pairing its own dark variant. Add a full status tier, tuned to sit on graphite (slightly desaturated, indigo-adjacent temperatures — not stock Tailwind):

```css
:root {
  --success:      #0f9d6e;  --success-soft: #e6f7f0;  --success-soft-fg: #0b7a56;
  --warning:      #c27803;  --warning-soft: #fdf3e0;  --warning-soft-fg: #92590a;
  --danger:       #d6455d;  --danger-soft:  #fdeaee;  --danger-soft-fg:  #b02a44;
  --info:         var(--accent); /* info IS indigo — never a separate blue */
}
.dark {
  --success:      #34d399;  --success-soft: rgba(52,211,153,0.12);  --success-soft-fg: #6ee7b7;
  --warning:      #fbbf24;  --warning-soft: rgba(251,191,36,0.12);  --warning-soft-fg: #fcd34d;
  --danger:       #fb7185;  --danger-soft:  rgba(251,113,133,0.12); --danger-soft-fg:  #fda4af;
}
```

Note `--danger` is a rose-red (warm, slightly violet) rather than pure red — it harmonizes with indigo/violet. `Button`'s `danger` variant (`Button.tsx:16`, currently `bg-red-600`) migrates to it. Map all into `@theme inline` so `bg-success-soft` etc. work as utilities.

**Track accents** (`Dashboard.tsx:18–24` currently uses raw emerald/blue/violet/amber — including a *generic blue* for the core track, violating the brand rule) become tokens:

```css
--track-foundation: #0f9d6e;   /* emerald  — roots */
--track-core:       #5b57f0;   /* indigo   — the brand itself owns the core track */
--track-aiml:       #8b5cf6;   /* violet   */
--track-robotics:   #d97706;   /* amber    */
```

This kills the last generic blue in product UI and gives the graph, dashboard tiles, and heatmap one shared vocabulary.

### 1.3 Elevation system (name the levels)

Three shadows exist (`--shadow-card/pop/glow`); formalize them into five named levels with usage rules so engineers stop guessing:

| Level | Token | Use | Notes |
|---|---|---|---|
| 0 | none | Page background, inline rows | Border-only separation (`--subtle`) |
| 1 | `--shadow-card` | Cards, tiles, nav pills | Default resting elevation |
| 2 | `--shadow-pop` | Menus, popovers, hover-lifted cards, toasts | +`ring-1 ring-subtle` in dark mode (shadow alone vanishes on graphite) |
| 3 | `--shadow-modal` *(new)* | Modal/Drawer panels | `0 8px 16px rgba(0,0,0,.08), 0 32px 80px -16px rgba(16,18,28,.35)` (dark: heavier + `ring-1 ring-white/10`) |
| G | `--shadow-glow` | Accent-charged moments only: primary CTA hover, active nav, unlock pulse | Never on resting elements — glow must stay scarce to stay premium |

**Dark-mode rule (codify what `--panel` already does):** in dark, elevation is communicated by *lighter surface + inset ring + glow*, not by shadow spread. Add `--elevated-ring: rgba(255,255,255,0.08)` and use it in the Modal/Menu primitives.

### 1.4 Radius scale

Current usage is ad-hoc (`rounded-xl/2xl/3xl/full` everywhere). Fix the scale and the mapping:

- `--radius-xs: 6px` — checkboxes, tiny chips
- `--radius-sm: 10px` — inputs, buttons `sm`, menu items
- `--radius-md: 14px` — buttons `md`, inner cards, quiz options (≈ current `rounded-xl`)
- `--radius-lg: 20px` — cards, tiles (≈ `rounded-2xl`)
- `--radius-xl: 28px` — showcase panels, hero, modals (≈ `rounded-3xl`)
- `--radius-pill: 999px` — pills, badges, progress

Rule: **nesting steps down one level** (a `--radius-lg` card contains `--radius-md` controls). This one rule is most of what makes Linear/Vercel feel machined.

### 1.5 Spacing rhythm

4px base grid, with three named densities:

- **Control padding:** sm `10×6`, md `16×10` (Button md's current `px-5 py-3` is slightly heavy — tighten to `px-4 py-2.5` for a more instrument-like feel).
- **Card padding:** `--space-card: 20px` (mobile) / `24px` (desktop). Showcase panels: `28–36px`.
- **Page rhythm:** sections separated by `24px` (`space-y-6`, already the norm in `Dashboard.tsx:81`); page gutter `16px` mobile / `48px` desktop (`px-4 md:px-12`, already the norm in `PrimaryNav.tsx:17`). Keep `max-w-7xl`.

### 1.6 Typography hierarchy (exact spec — kills the 63-eyebrow drift)

| Role | Face | Size/leading | Weight | Tracking | Use |
|---|---|---|---|---|---|
| Display-XL | Sora | 56/60 (mobile 40/44) | 600 | −0.03em | Landing hero, hero % |
| Display-L | Sora | 32/38 | 600 | −0.02em | Page titles |
| Display-M | Sora | 22/28 | 600 | −0.02em | Card titles, drawer subject title |
| Display-S | Sora | 17/24 | 600 | −0.01em | Sub-cards, quiz question |
| Body | Geist | 14/22 | 400/500 | 0 | Default UI text |
| Body-S | Geist | 13/19 | 400 | 0 | Secondary copy, list metadata |
| Caption | Geist | 12/16 | 500 | 0 | Timestamps, helper text |
| **Eyebrow** | JetBrains Mono | 11/14, uppercase | 500 | **0.14em** | Section labels — the signature |
| **Eyebrow-S** | JetBrains Mono | 10/12, uppercase | 500 | **0.12em** | In-card micro-labels, nav detail lines |
| Metric-XL | JetBrains Mono | 44/44 tabular | 600 | −0.01em | Hero numbers *(switch from Sora — mono numerals are the "instrument" move)* |
| Metric-M | JetBrains Mono | 24/28 tabular | 600 | 0 | Stat tiles |
| Code | JetBrains Mono | 13/20 | 400 | 0 | Code, AI answers' code blocks |

Two eyebrow sizes and two tracking values, total — replacing today's seven tracking values from 0.06 to 0.22em. Ship as a `<Eyebrow size="md|sm">` primitive plus `text-eyebrow` utilities; migrate mechanically (63 sites are grep-able: `font-mono text-\[\d+px\] .*uppercase`).

**Numeric rule:** every metric gets `font-variant-numeric: tabular-nums` (add a `.tabular` utility). Percentages, streaks, counts never reflow as they tick.

### 1.7 Motion tokens (extract from per-file duplication)

The house easing `[0.22,1,0.36,1]` is re-declared in `Dashboard.tsx:73`, `InsightsPage.tsx`, `index.css:232`. Create `src/lib/motion.ts`:

```ts
export const EASE_OUT = [0.22, 1, 0.36, 1] as const; // "lux" — decisive arrival
export const EASE_INOUT = [0.65, 0, 0.35, 1] as const; // layout shifts
export const DUR = { fast: 0.15, base: 0.25, slow: 0.45, hero: 0.7 } as const;
export const STAGGER = { list: 0.05, section: 0.09 } as const;
export const rise = (reduce: boolean) => reduce ? {} : { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: DUR.slow, ease: EASE_OUT } } };
```

---

## 2. Signature moments (ownable, buildable)

### 2.1 "The Constellation" — the lattice as living hero

**Where:** Dashboard hero panel (replacing the decorative blur blobs in `Dashboard.tsx:88–98`), landing hero, onboarding finale, OG/share cards.
**What:** A miniature, non-interactive render of the *user's actual* dependency graph inside the always-dark `--panel`: each subject a 3px node, edges as hairlines. Completed nodes glow indigo with a soft bloom; in-progress nodes pulse gently (`lux-glow-pulse` keyframe already exists at `index.css:256`); locked nodes are `--graphite-6` dots. As the user progresses, *their* constellation visibly lights up — the hero stops being a static 0% and becomes a personal artifact.
**Build:** `graphLayout.ts` already computes positions; render to SVG at ~0.15 scale with `pointer-events-none`, color by the same `nodeStateOf` logic in `DependencyGraph.tsx:9–19`. ~150 LoC, pure derivation from existing data. Reduced-motion: no pulse, static glow.

### 2.2 "Unlock ripple" — mastery propagates through the graph

**Where:** The moment a subject reaches 100% (drawer "mark complete", quiz pass completing a subject).
**What:** A full-screen but restrained sequence (1.6s total): (1) the subject card/drawer header sweeps to the success state with a mono `COMPLETE` eyebrow stamp; (2) a modal-level panel shows the constellation with the completed node flaring, then indigo light travels along its outgoing edges (SVG `stroke-dashoffset` animation, 500ms each) to the newly-unlocked subjects, which switch from locked-gray to available-white with a scale pop (0.92→1, `EASE_OUT`); (3) a line of mono text: `UNLOCKED: Operating Systems · Databases` with a "Start next" primary CTA and quiet "Later" dismiss.
**Why ownable:** celebration derived from the *structure* of the curriculum, not confetti. No competitor can copy it without having a prerequisite lattice.
**Build:** trigger from the existing completion detection (`isSubjectComplete` flips); new `<UnlockMoment>` modal on the Modal primitive; unlocked set = subjects whose `prereqsMet` newly became true (diff before/after). Reduced-motion: static panel listing unlocked subjects, no travel animation.

### 2.3 "Today ribbon" — the daily instrument strip

**Where:** Top of Dashboard, replacing the three competing advisors as *the* entry point (audit §4.2).
**What:** A single full-width `--panel` strip, styled like a departure board: left, a mono clock-style block `TODAY · WED 18 JUL`; center, the composed session as segmented mono chips — `▸ 2 REVIEWS DUE · 12 MIN` `▸ CONTINUE: DS&A ▸ HEAPS · 25 MIN` `▸ QUIZ: GRAPHS · 8 MIN` — with a thin progress fill under each that fills as the user completes segments during the day; right, one primary button: **Start session (~45 min)**. Completing all segments flips the ribbon to a quiet success state with the streak flame ticking up *in place* (counter roll).
**Build:** composition of existing domain modules — `dueTopicKeys` (spacedRepetition), planner's current block, `recommend.ts` top item. The "session" is just a queue that deep-links to Revise → drawer topic → quiz in order; session state in a small `todaySession` slice of the store, reset at local midnight.

### 2.4 "The Ledger" — AI tutor as a premium console

**Where:** Replaces `AiTutorPanel` (currently a one-shot Q&A, `AiTutorPanel.tsx:33–58`), promoted from an inline per-topic widget to a right-side sheet available anywhere in the drawer via a persistent "Tutor" tab and `?` key.
**What:** A threaded chat whose visual identity is a *lab notebook*: user turns as right-aligned quiet graphite bubbles; tutor turns as full-width typeset answers (no bubble) with a hairline indigo left rule and a mono header line `TUTOR · re: Heaps · 14:32`. Tokens stream in with a subtle indigo caret. Top bar: context breadcrumb (`DS&A ▸ Heaps`) as removable chips, and a **quota meter** — a thin segmented mono bar `AI BUDGET ▮▮▮▮▮▯▯ 71%` (data already exists server-side for the daily quota; expose remaining/limit in the response headers or a `/me/quota` read). History persists per topic (localStorage first, server later). Quick prompts (already good, `AiTutorPanel.tsx:6–11`) stay as chips above the composer.
**Build:** backend needs SSE/streaming on the Groq proxy (or chunked fetch); frontend renders with the existing `Markdown` component per-delta. Quota surfacing turns the current invisible-429 failure into a designed state: at 0, the composer swaps to a calm `--warning-soft` notice with reset time.

### 2.5 "Mastery seal" — the subject completion artifact

**Where:** Completed subject cards in the explorer, drawer header of completed subjects, and a shareable card from Insights.
**What:** A machined "seal": circular mono ring text (`MASTERED · CS-201 · LATTICE`), the subject code in Sora center, indigo→violet gradient stroke, subtle engraved (inset-shadow) treatment on light / glow on dark. Explorer cards for mastered subjects get a small seal in the corner instead of just turning green (audit §4.3 flagged the anticlimactic green). The shareable version composes the seal + constellation snapshot + streak into a 1200×630 OG-style card — the growth loop the audit asked for.
**Build:** one SVG component (`<MasterySeal code size>`); share card rendered client-side to canvas (or a `/share` route screenshotted by a backend renderer later).

### 2.6 "Command line" — ⌘K palette as the sixth nav element

**Where:** Global, in the app shell.
**What:** Not a generic command palette: the Lattice version opens as a mono-first console (`>` prompt, JetBrains Mono input) over a `--shadow-modal` panel. Sections: Jump to subject (fuzzy over 29 subjects with per-track color dot + progress %), Actions (`Start today's session`, `Ask the tutor…`, `Log a project`, `Toggle theme`), and Recent. Subject rows show `code · title · ▮▮▮▯ 68%` mini-meters. This makes the "instrument" thesis tactile and answers the audit's missing-global-search finding (§1.3.5).
**Build:** on the new Modal primitive + a tiny fuzzy matcher over `useCurriculum().bySlug`; no new data needed.

---

## 3. Motion language

**Doctrine: motion is a state-change receipt, never decoration.** Three tiers:

1. **Micro (100–200ms, `EASE_OUT`)** — hover lifts (existing `-translate-y-0.5` idiom), press `active:translate-y-px`, menu/popover entry (opacity + 4px rise + scale 0.98→1), toast entry. Exits are ~40% faster than entries (dismissal should feel instant).
2. **State (250–450ms, `EASE_OUT`)** — the meaningful tier:
   - **Status changes:** topic pill sweeps its fill left→right (250ms) rather than snapping; the drawer progress bar and hero % *roll* to the new value (animate number via spring, bar via width).
   - **Unlocks:** locked→available nodes/cards do a 0.92→1 scale + border-color crossfade — the only place scale-pop is allowed.
   - **Streak tick:** flame chip does a single small y-bounce with the number counter-rolling.
   - **Drawer/modal:** drawer slides 24px + fade (300ms in / 180ms out); modals fade+scale 0.97→1.
3. **Ceremonial (700–1600ms, choreographed)** — reserved exclusively for: unlock ripple (§2.2), first onboarding constellation reveal, track completion. Never more than one ceremonial moment per session on screen.

**Stay still:** typing surfaces (notes, tutor composer), quiz questions once revealed (no distracting motion while thinking), data tables, the heatmap, and anything mid-scroll. Page-load stagger stays (existing `container/rise` pattern) but capped at ~6 staggered children — long lists appear instantly after the sixth.

**Reduced motion:** all tier-2/3 animations collapse to instant state swaps with a 150ms opacity crossfade; counters snap. The existing discipline (`useReducedMotion` everywhere + the CSS block at `index.css:261–269`) is the enforcement pattern; the shared `motion.ts` helpers take `reduce` as an argument so it can't be forgotten.

---

## 4. Page-by-page redesign priorities (ranked)

### 4.1 Onboarding (new, P0 — highest impact in the product)

Three full-screen steps on the auth layout's split-panel chrome (dark `--panel` left, form right), reachable from signup *and* directly from the landing CTA for guests (no login page detour, per audit §4.1):

1. **Goal & rhythm.** "What are you building toward?" — four large selectable cards (Placements / Research / Shipping products / Depth-first) using the SegmentedControl idiom at card scale; below, weekly-hours as a mono-labeled slider (styled with `accent-[color:var(--accent)]` — fixing the blue-fallback bug class) and level pills. Writes the real `LearnerProfile` instead of the silent default (`AppDataContext.tsx:33–39`).
2. **Mark what you know.** The constellation renders live at full width; user taps subjects they already know — each tap lights the node and auto-lights satisfied prereq chains (bulk `markSubjectComplete`). Mono counter top-right: `14/29 MARKED · EST. START: TRACK 2`. This is the signature first-touch moment — the user literally sketches their mind onto the lattice.
3. **Your path.** Ceremonial reveal: the graph reorients, the recommended next subject flares, and the Today ribbon assembles beneath it with a single **Start your first session** CTA → lands on `/app/dashboard` with everything already true.

### 4.2 Dashboard → "Today" (P0)

Restructure top-to-bottom: (1) **Today ribbon** (§2.3) — the single primary CTA; (2) **hero panel** with the constellation (§2.1) replacing blur blobs, keeping the big % (now Metric-XL mono, counter-rolled) and streak chip; (3) **Continue card** merged *into* the ribbon (it's a segment, not a rival card — deletes the current three-advisor competition); (4) track tiles retitled with track tokens (§1.2) replacing raw emerald/blue classes; (5) `RecommendationsCard` demoted to "Also worth a look" (max 3, quiet outline rows).

### 4.3 Subject drawer → "Study session" (P0-P1)

Keep drawer-as-route. Changes: (a) header gains a sticky compact mode on scroll (36px, code + title + mini progress) so context never scrolls away; (b) each chapter's topic rows get a **Focus** affordance — entering focus mode dims other chapters, shows the topic's resources + notes + Tutor tab in a two-column layout, with a `Next topic ↓` progression key at the bottom (turns bookkeeping into a session, audit §4.3); (c) `TopicStatusControl` rebuilt on the Menu primitive — tap opens a proper popover with the four states + icons (fixes the touch-dead `group-hover` menu at `TopicStatusControl.tsx:36`); (d) load state becomes a skeleton mirroring header/chapter anatomy; error gets a retry button; (e) completing the last topic triggers the Unlock ripple (§2.2).

### 4.4 AI Tutor "Ledger" (P0-P1) — as specced in §2.4.

### 4.5 Curriculum explorer + graph (P1)

(a) View toggle, track filter, and search move to URL params (`?view=graph&track=ai_ml&q=`) — shareable and back-button-safe; (b) **Graph becomes the default view** for returning users (it's the differentiator; list remains one toggle away); (c) graph nodes restyle to the instrument language: mono subject code + 2px progress underline inside each node, state colors from status/track tokens; edges from completed nodes render indigo at 40%; (d) pinch-zoom via two-pointer tracking added to the existing pointer handlers (`DependencyGraph.tsx:66–100`); (e) hover/tap opens a Tooltip-primitive card (title, %, est hours, "Open") replacing the `title=` attribute; (f) mastered cards in list view get the Mastery seal corner mark.

### 4.6 Revise (P1)

Reframe from "flashcard chore" to "calibration": header shows a mono gauge `DUE TODAY: 7 · STREAK SAFE UNTIL 21:00`; cards get the quiz's polish (grade buttons as full-width segmented control with key hints `1 2 3 4`); after-session summary screen reuses the session-summary anatomy (what moved from weak→revised, next due dates as a mono timeline). Weak-topic flooding fix pairs with passing `topics` to `generateQuiz` (audit §4.5) so the queue is trustworthy.

### 4.7 Landing (P1-P2)

(a) "Explore the roadmap" now routes to a real **public `/roadmap`** page — the full interactive graph, read-only, with an "It's yours — start marking what you know" CTA into guest onboarding (curriculum reads are already public; this is conversion + SEO); (b) hero visual becomes the constellation with a slow ambient light-up loop (reduced-motion: static); (c) all pill CTAs migrate to `<Button>`.

### 4.8 Insights (P2)

Add a weekly trend sparkline row (mono axis labels), differentiate heatmap intensity by topics-completed rather than raw touches, and add **Share progress card** (§2.5). Stat tiles adopt Metric-M mono.

---

## 5. Layout & IA restructure

### 5.1 App shell

Keep the top-bar + horizontal nav on desktop — a sidebar would fight the wide graph/dashboard canvases — but tighten it: merge `Header` and `PrimaryNav` into a single 56px bar (logo · nav pills center · sync/⌘K/account right). Nav pills drop the two-line detail text (`PrimaryNav.tsx:41–46`, currently making the nav two text rows tall); the detail line moves into a Tooltip. Active pill keeps `accent-soft + glow`. Add the **⌘K trigger** as a visible mono chip (`⌘K`) — discoverability plus brand.

**Mobile:** bottom tab bar, 5 slots: Today, Curriculum, Revise, Projects, Insights (Plan folds into Today's ribbon settings). 64px, `--elevated` with top hairline, safe-area padded, active tab indigo with a 2px top indicator. The drawer and quiz already handle full-screen correctly.

### 5.2 Density strategy

Two densities, chosen by surface: **Reading** (cards, drawer content, tutor — current comfortable spacing) and **Instrument** (stat tiles, Today ribbon, graph nodes, admin tables — tighter 4px-grid rows, mono numerals, hairline separators). Never mix within one card. This lets Lattice feel calm where you read and dense where you scan, which is the Linear trick.

### 5.3 Designed states (build once as primitives, per audit §2.2)

- **`<EmptyState icon title body cta>`** — dashed `--radius-lg` border, icon chip in `accent-soft`, Eyebrow + Display-S + Body-S, one CTA. Replaces the duplicated Revise/Projects anatomies.
- **Loading** — every surface gets a skeleton that mirrors its real anatomy (shimmer via existing `.animate-shimmer`); bare spinners only inside buttons. Add the drawer skeleton first (highest traffic).
- **Error** — `<ErrorState>` card: `--danger-soft` icon chip, plain-language message, always a Retry button that refetches (not `window.location.reload()`), mono detail line (status code) collapsed behind "Details". Per-route error boundaries so the shell survives.
- **Offline** — persist last-good tracks/graph/subject details (localStorage/IDB at the app layer; SW stays API-clean per the documented gotcha). Offline launch shows content with a quiet mono `OFFLINE · SHOWING SAVED DATA` chip in the header instead of the current dead-end error.
- **Confirm** — `<ConfirmDialog>` on the Modal primitive with typed-confirmation option for destructive reset; deletes `window.confirm` (`AccountMenu.tsx:134`).
- **Toasts** — single `<ToastProvider>` queue, bottom-center, `--elevated` + `--shadow-pop` + hairline ring (fixes the background-less `VerificationNotice`), max 3 stacked, mono eyebrow for the category (`SYNCED`, `SAVED`, `UPDATE READY`), lucide `X` (kills the literal ✕).

### 5.4 Primitive kit to ship (the "palette → kit" close)

`Modal` + `Sheet` (drawer shell) on `useModalA11y` · `Toast` · `Menu/Popover` (touch-first) · `SegmentedControl` · `Tabs` · `EmptyState` · `ErrorState` · `Eyebrow` · `Tooltip` · `Spinner` · `Metric` (mono tabular number + label) · `Meter` (thin segmented quota/progress strip). Then migrate the 23 hand-rolled pill buttons to `<Button>` — after which a brand tweak is one file again.

---

## 6. Phased rollout

### Phase A — Quick wins (days)
1. Token additions: status + track tokens, radius/spacing/type scale variables, `motion.ts` (§1.2–1.7).
2. Polish bug sweep: VerificationNotice background, ProfileEditor blue fallback → `var(--accent)` (no hex fallback), UpdateToast `X` icon, Button `danger` → `--danger`.
3. `<Eyebrow>` + `<Spinner>` + `<Metric>` primitives; migrate eyebrows by grep (63 sites, mechanical).
4. Rebuild `TopicStatusControl` on a minimal touch-safe Popover (the one real bug hurting mobile users today).
5. URL-persist curriculum view/filter/search.

### Phase B — Kit + loop (2–3 weeks)
6. Ship Modal/Sheet/Toast/Menu/SegmentedControl/EmptyState/ErrorState/Tooltip; ConfirmDialog replaces `window.confirm`; migrate pill buttons to `<Button>`; drawer skeleton + retry states.
7. **Today ribbon** on Dashboard; merge Continue into it; demote Recommendations. (Composition of existing domain modules — no backend work.)
8. Quiz targeting: pass `topics`/`difficulty`, flag only missed topics weak; Revise session summary.
9. Offline persistence of last-good curriculum + header OFFLINE chip.
10. Graph pinch-zoom + node restyle + tooltip cards; graph-default for returning users.

### Phase C — Flagship (month+)
11. **Onboarding wizard** (3 steps, constellation mark-what-you-know) — the P0 product gap.
12. **AI Tutor "Ledger"**: streaming backend + threaded UI + quota meter + per-topic history.
13. **Unlock ripple** + **Mastery seal** + shareable progress card.
14. **⌘K Command line**; merged single-bar shell; mobile bottom tabs.
15. Public `/roadmap` page wired to the landing CTA (conversion/SEO).
16. Architecture support: extract sync engine to `lib/progressSync.ts` with tests; adopt `patchProgress` for quiz/grade writes; small subject-detail cache so drawer opens are instant.

**Sequencing logic:** A hardens the foundation the rest builds on; B closes the daily-loop and consistency gaps with pure-frontend work; C ships the three moments (onboarding, tutor, unlock) that justify "premium" as a word users would use. Each phase leaves the app shippable.

---

## 7. What we will not do

- No rebrand, no new fonts, no Inter, no generic blue anywhere (including track colors — fixed in §1.2).
- No purple-gradient washes on chrome; gradients remain confined to panel interiors and progress fills.
- No confetti libraries; celebration is structural (light propagating through the lattice).
- No sidebar-ification of the desktop shell; no dark-mode-only design (both themes stay first-class, dark verified first for every new surface since the graphite identity lives there).
- No motion without a state change, and nothing that ignores `prefers-reduced-motion`.
