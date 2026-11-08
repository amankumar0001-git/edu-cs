# Human-Friendly Lattice — Design Spec

**Date:** 2026-07-18
**Status:** Approved (design), first slice in progress
**Author:** pairing session

## Goal

Shift Lattice's *direction* toward human friendliness without regressing the
committed **"Technical Luxe"** visual language. Lattice today is rigorous and
precise to the point of being intimidating ("Structure your mastery,"
"prerequisite lattice," "no shaky foundations," a wall of 817 topics starting at
0%). We keep the rigor and the premium look; we lose the coldness.

### Decisions locked with the user

- **Voice/personality:** calm, encouraging *mentor* — warm, plain-spoken,
  sophisticated, never saccharine or gamified/childish.
- **Visual scope:** *tone & behavior only.* Technical Luxe palette, fonts
  (Geist/Sora/JetBrains Mono), elevation, and shapes are **untouched**. The
  "softer feel" is delivered **additively within** the system (welcoming empty
  states, a warm first-run moment, gentle milestone motion, more breathing room),
  never by repainting the app.
- **Starting scope:** first-run + empty states + the loudest scary copy. Prove
  the direction on the surfaces where intimidation actually happens, then sweep
  the rest of the app in a later pass.

## The voice — five principles

Every new user-facing line is checked against these:

1. **Reassure, never pressure.** Progress is a journey *started*, never a deficit
   reported. No guilt mechanics, no fake urgency.
2. **Confidence without hype.** No exclamation spam, no "crush it," no
   cheerleading. Quiet, grounded encouragement.
3. **Respect the learner's intelligence.** Keep the rigor; lose the coldness.
   Plain words over jargon in *instructions* ("the right next step," not
   "prerequisite lattice" as a command). "Lattice" remains the brand name.
4. **Speak to one person.** "You," present tense, active voice, warm.
5. **Celebrate real milestones, softly.** First topic, first subject, returning
   after a gap — a quiet, premium moment, never childish.

### Representative before → after

| Surface | Before | After |
|---|---|---|
| Dashboard subtitle (fresh) | `0 of 29 subjects mastered · 0/817 topics done` | "You're right at the start — nothing done yet, and that's exactly where you should be. Let's take the first step together." |
| Dashboard subtitle (progressing) | `3 of 29 subjects mastered · 41/817 topics done` | "3 subjects done · 41 topics under your belt" (additive, not fraction-of-huge-total) |
| Locked subject | `Needs: Introduction to Programming, Discrete Mathematics` | "Opens up after Introduction to Programming and Discrete Mathematics — you'll get there." |
| Landing step | "Advanced subjects stay locked until their prerequisites are complete — no shaky foundations." | "You grow into the advanced subjects — each one opens once you're ready, so you're never in over your head." |

## Architecture

What makes this a *direction* and not a one-off pile of string edits:

- **`src/content/voice.ts`** — one typed source of truth for human-facing
  microcopy: greetings, empty-state content, encouragement lines, milestone
  lines, and the locked/next reframe helpers. The personality becomes reviewable
  in one place and trivial to extend during the later sweep.
- **`pickEncouragement(state)`** — a small pure function (+ a thin hook wrapper)
  mapping learner state to the right supportive line. States:
  `fresh` · `in-progress` · `just-hit-first-milestone` · `returning-after-gap` ·
  `all-caught-up`. This is the "coaching brain," kept lean — no framework.
- **`<EmptyState>` in `src/ui`** — a reusable Technical-Luxe empty state (mono
  eyebrow, Sora heading, `shadow-card`, `accent-soft` icon chip, generous
  padding) so Insights/Revise/Projects/Dashboard share one warm, premium pattern
  instead of ad-hoc scary zeros.
- **`<WelcomeCard>` on the dashboard** — a *dismissible* first-run greeting
  persisted to the existing local progress store. **Not** a modal wizard (that
  was explicitly out of scope): warm hello, one line of reassurance ("nothing's
  required, you can't break anything, start wherever feels right"), one clear
  **Start here → Introduction to Programming** CTA. Built entirely from existing
  tokens.
- **One milestone micro-moment** — first topic done / first subject mastered gets
  a soft accent glow via the existing `motion` library, honoring
  `prefers-reduced-motion`. Premium, not confetti.

## First slice (built now)

1. First-run `WelcomeCard` on the dashboard.
2. Dashboard empty/low-progress framing (hero subtitle + recommended-next
   warmth) driven by `pickEncouragement`.
3. Empty states for Insights, Revise, Projects via the shared `<EmptyState>`.
4. Loudest scary copy reframed: locked-subject `Needs:` (Curriculum +
   SubjectDrawer), Landing steps/features, warmed "What to do next" detail lines.
5. Streak framing de-guilted; add a "welcome back" for returning-after-a-gap.

## Explicitly deferred (later full-app sweep)

- Full copy rewrite of every admin/settings/error surface.
- A dedicated multi-step onboarding wizard.
- Email/notification copy.
- **Anything touching palette/fonts/shapes** — Technical Luxe stays exactly as-is.

## Testing

- Unit: `pickEncouragement` (state → message mapping) and the locked-copy
  reframe helper.
- Component: `WelcomeCard` (renders + dismiss persists), `EmptyState` variants.
- Manual: browser pass on the fresh-guest flow (app runs locally on :3002).

## Non-goals / guardrails

- Do not regress Technical Luxe (see project memory `design-language-technical-luxe`).
- No new colors, fonts, or rounded-everything redesign.
- Keep copy sophisticated: reject anything that reads as gamified, cutesy, or
  hype.
