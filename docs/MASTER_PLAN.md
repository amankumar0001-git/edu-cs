# Lattice — Master Plan (2026-07)

**The single merged plan: product, design, architecture, free-API strategy, multi-model AI, and the business path to a multi-million-dollar platform.**

Produced 2026-07-18 from a full multi-agent analysis: frontend + backend audits, product-state review, premium design direction, and live web research on free APIs, the AI-provider landscape, and ed-tech economics. The eight underlying reports live in [`docs/research/`](./research/) — this document is the synthesis and the *sequence*. It supersedes the phase ordering in [`IMPROVEMENT_PLAN.md`](./IMPROVEMENT_PLAN.md) where they conflict (notably billing rails and B2B timing); everything already shipped per [`REMAINING_WORK.md`](./REMAINING_WORK.md) is treated as done.

---

## 1. Where Lattice actually stands

**The good (verified by audit):**
- Engineering quality is unusually high for a pre-launch product: production-grade auth (refresh rotation with theft revocation, single-use OAuth codes, fail-closed prod secrets), optimistic concurrency on progress, per-user AI cost quotas, 80% backend coverage gate with real-Postgres CI, a complete dual-theme semantic token system, code-split routes, reduced-motion discipline.
- Content is a real moat *seed*: 4 tracks, 29 subjects, 253 chapters, 817 topics, 5,941 subtopics, ~269k words of uniformly structured notes, 145 tiered project ideas, 41 prerequisite edges.
- The differentiator is genuine: **enforced prerequisite gating on an interactive DAG** — roadmap.sh draws the map; Lattice *executes* it. Nobody else has this as a first-class mechanic.

**The honest gaps:**
- **Pre-revenue, pre-launch, no distribution.** Zero billing, no SEO-visible content (SPA-only), no community, no owned practice (users can't write/run code), and the "defensible credential" positioning has no ground truth behind it (mastery is self-clicked; quizzes are LLM-generated fresh each time).
- **One launch-blocking bug:** `TRUST_PROXY_HEADERS` is declared but never consumed — behind nginx, *every visitor shares one per-IP rate-limit bucket*. The first traffic spike 429s the whole site.
- **No background-job tier** (purge functions exist but are never called), no curriculum caching, no metrics, and five owner-blocked ops items (email creds, Sentry DSN, backup target + restore drill, purge cron, secret rotation).
- **The product loop is fragmented:** no onboarding (the planner profile silently defaults), three competing "what next" surfaces, and a one-shot non-streaming AI tutor that undersells the headline feature.

**The economics headline from research:** AI COGS are trivial (~$0.03/MAU routed, ~$150–200/mo at 10k MAU). **Retention and distribution are the existential risks — not tokens.**

---

## 2. Strategic decisions (adjudicated — stop re-litigating these)

These resolve real contradictions between the research reports and older docs (full reasoning in [`research/critique.md`](./research/critique.md)):

| # | Decision | Rationale |
|---|---|---|
| D1 | **Billing = Paddle (merchant of record, global) + Razorpay (India/UPI). Stripe is retired from all plans.** | Stripe is invite-only for Indian businesses since May 2024. MoR's ~5% fee buys out global VAT/GST compliance until well past $500k ARR. The billing schema work (plans/subscriptions/entitlements, idempotent webhook events) survives — rail-agnostic. |
| D2 | **Year 1 is prosumer (Boot.dev model), not B2B.** | Enterprise readiness is 3/10 and B2B before $10k MRR is how a solo founder builds an org schema nobody buys. Only cheap forward-compat concessions (role enum when auth is next touched). No org tables, no SSO, no SCIM until a pilot customer exists. |
| D3 | **Open-source the curriculum *spine* (subjects, prerequisite edges, concept lists, resource links) — never the ~269k words of notes/pitfalls/outcomes or the AI-grounding corpus.** | The spine is the roadmap.sh-style growth asset; the notes are the moat. This license boundary is irreversible — write it into the repo before publishing. |
| D4 | **Free AI tier tightens to ~5 tutor messages + 1 quiz/day (from 20 req/day). Premium = unlimited.** | A quota nobody hits produces no paywall pressure and no conversion signal. `ai_quota_hit` is the leading indicator for free→paid conversion. Cheap routing makes even free-tier serving near-costless. |
| D5 | **No TanStack Query.** Small bespoke subject-detail cache + last-good curriculum persistence (offline fix) instead. | The custom sync layer is proven and already decided; re-litigating it burns time. |
| D6 | **Gemini free tier never serves user conversations** (free-tier data may train). Free tier is for batch jobs over Lattice's own corpus only (quiz-bank pre-generation, summaries). User traffic goes to paid tiers / no-training terms. | Consistent with the GDPR-careful posture already built. Cost impact is negligible. |
| D7 | **Prerendering/SSG moves up from "Phase 4" to the distribution phase (months 4–6).** | It is the enabler of the only zero-budget acquisition engine (programmatic SEO). Silence = the growth loop slips a quarter. |
| D8 | **Lifetime tier ships with an AI fair-use cap** (or cheap-model-only routing). | A lifetime buyer consumes AI tokens forever; without a cap it's a negative-margin annuity. |
| D9 | **PostHog for product analytics now; owned `event` table only when server-side features need queryable history. One shared event schema.** | Don't instrument twice. |
| D10 | **Graph-as-default-view for returning users is an A/B experiment, not a decree.** | The graph is the brand, but the list is the faster daily task surface. Let data decide. |

**Explicit not-doing list (year 1):** B2B/multi-tenancy build-out, voice tutor as a priority (cost math is real, demand is unproven — parked behind vision help), HN/Lobsters "Pulse" feeds (manufactures opens, not learning; conflicts with design restraint), XP leagues/hearts/lives (cheapens the brand for a serious audience), in-app forum (Discord first), runtime translation i18n, on-device/WebGPU models, TanStack Query, semantic cache before exact-match cache proves out.

---

## 3. The five headline moves

Everything in the sequenced roadmap (§9) serves one of these:

1. **Close the launch gates.** Proxy-IP rate-limit fix, background-job tier, curriculum caching, Turnstile bot shield, and the five owner-blocked ops items. ~1–2 weeks, fully specified, everything else gates on it.
2. **Ship revenue plumbing.** Paddle + Razorpay, PPP pricing, and convert the existing AI quota boundary into the Premium paywall. The quota system already is the enforcement point — the paywall is mostly config + checkout + upgrade UX.
3. **Build the daily-loop spine.** Onboarding wizard → "Today ribbon" unified session → streamed, threaded AI tutor ("The Ledger") — on top of one backend investment: the **LLM service layer** (provider registry, SSE, dollar-cost quotas, response cache). This attacks retention, the actual economic threat.
4. **Own practice + assessment.** Self-hosted Judge0 coding exercises and a human-reviewed question bank → mastery assessments → verifiable certificates. This is the difference between "roadmap.sh with AI" and a platform people pay $96/yr for — and the only honest backing for the "defensible credential" positioning.
5. **Turn the graph into the distribution engine.** Prerendered public concept pages (pSEO), public `/roadmap`, open-sourced spine, shareable progress/OG cards, public profiles. The only zero-budget acquisition system available.

---

## 4. Product strategy & innovative features

### 4.1 The core loop (retention)
- **Onboarding wizard (P0):** 3 steps — goal & rhythm → *"mark what you know" by tapping the constellation* (the signature first-touch: the user sketches their mind onto the lattice, bulk-completing known subjects) → ceremonial path reveal landing on a live dashboard. Kills the silent profile default.
- **Today ribbon (P0):** one departure-board strip composing due reviews + planner block + quiz into a single session with one **Start session** CTA. Replaces the three competing advisors. Pure composition of existing domain modules (`spacedRepetition`, `planner`, `recommend`).
- **AI Tutor "The Ledger" (P0):** streamed, threaded, per-topic chat styled as a lab notebook, with a visible mono quota meter (`AI BUDGET ▮▮▮▮▮▯▯ 71%`). Turns the invisible-429 failure into a designed upsell moment. Requires the LLM service layer (SSE).
- **Spaced repetition + streaks with freezes:** already shipped; add streak freezes (~48% longer streaks in evidence), one daily web-push nudge max, and quiz topic-targeting (pass `topics`/`difficulty` — the API supports it; the UI never sends it, so failed quizzes currently flag whole subjects weak).
- **Unlock ripple + Mastery seal:** celebration derived from the curriculum's structure (indigo light propagating along real prerequisite edges to newly unlocked subjects; a machined seal artifact per mastered subject). Uncopyable without a lattice; doubles as the share-card asset.

### 4.2 Practice & credentials (willingness-to-pay)
- **In-app coding exercises (Judge0 CE, self-hosted):** "implement merge sort, pass the hidden tests" inside each subject. Converts Lattice from a reading/quiz product into a practice platform — the single biggest driver of retention and payment in this market. **Security spec required before build** (§7.3).
- **Owned question bank:** batch pre-generate candidate items from Lattice's own corpus (DeepSeek off-peak / batch APIs at −50–75%), human-review every item, version banks against `content_version`. LLM-fresh quizzes remain for practice; *assessments* draw only from the reviewed bank.
- **Boss-level mastery assessments → certificates:** gated per-subject checks (reviewed bank + optional AI-proctored set), then Open Badges 3.0 signed credentials rendered on public profiles. Strict chain: bank → assessments → certificates → (much later) B2B "verified skills."
- **Interview-prep packs ($49 one-time):** prerequisite-ordered slices of the graph ("ML Engineer Interview," "New-Grad SWE") + drills + AI mock-interviewer credits ("Interviewer mode" — the tutor conducts and scores a mock interview). LeetCode-urgency purchase and a Premium on-ramp.
- **Growth bet (cheap, viral, unique):** *Prerequisite audit for GitHub repos* — paste a repo, Lattice infers the subjects it assumes and renders your personal gap-graph. Shareable output, single LLM call over the spine, perfect HN demo.

### 4.3 Content depth via free APIs (zero AI cost)
Per-subject enrichment using the cached-cron pattern (§6): curated YouTube lecture playlists (MIT/Stanford/CMU embeds), annotated textbook panels (Open Library), top Stack Overflow pitfalls per concept, Wikipedia glossary popovers, arXiv/Semantic Scholar paper feeds with TLDRs (AI/ML/Robotics tracks only — garnish, not a feed product).

---

## 5. Premium design direction — "Technical Luxe v2: the instrument panel for mastery"

Full spec: [`research/design-direction.md`](./research/design-direction.md). The language (Geist + Sora + JetBrains Mono, graphite + indigo, dual themes) is right — evolve it from a *palette* into an *instrument*. Three principles: **the lattice is the brand** (the graph appears at every level: onboarding, hero, celebrations, share cards, favicon), **numbers are sacred** (all metrics in JetBrains Mono tabular figures with counter-rolls), **restraint is the luxury** (one primary CTA per screen; glow stays scarce; celebration reserved for real events).

- **Tokens (additive, no renames):** semantic status colors tuned to graphite (rose-red danger; info *is* indigo — never a separate blue), track accent tokens (core track becomes indigo, killing the last generic blue), a named 10-step graphite ramp, 5-level elevation with a dark-mode ring rule, fixed radius scale ("nesting steps down one level"), exact type hierarchy (two eyebrow specs replacing 63 hand-typed variants with 7 tracking values), shared `lib/motion.ts` (house easing `[0.22,1,0.36,1]`, three duration tiers).
- **Primitive kit (the "palette → kit" close):** Modal/Sheet on `useModalA11y`, Toast queue, touch-first Menu/Popover, SegmentedControl, Tabs, EmptyState, ErrorState with real retry, Eyebrow, Tooltip, Metric, Meter, ConfirmDialog (kills `window.confirm`). Then migrate the 23 hand-rolled pill buttons to `<Button>`.
- **Signature moments:** Constellation hero (the user's real graph glowing in the always-dark panel, replacing decorative blur blobs), Unlock ripple, Today ribbon, Tutor Ledger, Mastery seal, mono-first ⌘K command console.
- **Shell:** merged single 56px top bar with visible `⌘K` chip (no sidebar); mobile gets a 5-slot bottom tab bar (Plan folds into Today). Two densities — Reading vs Instrument — never mixed in one card.
- **Motion doctrine:** motion is a state-change receipt. Micro 100–200ms; state 250–450ms (status sweeps, counter rolls, unlock pops); ceremonial 700–1600ms reserved for unlock ripple/onboarding/track completion. Typing, quiz, and reading surfaces stay still. Reduced-motion collapses everything to crossfades.
- **Fix the polish bugs on premium moments:** background-less VerificationNotice toast, ProfileEditor's generic-blue `#2563eb` fallback, literal ✕ glyph, hover-only (touch-dead) TopicStatusControl menu, graph pinch-zoom.
- **Non-goals:** no Inter, no generic blue, no gradient-washed chrome, no confetti, no sidebar, nothing that ignores `prefers-reduced-motion`.

---

## 6. Free-API integration strategy

Full report with verified 2026 limits and sources: [`research/research-free-apis.md`](./research/research-free-apis.md).

**One architecture rule makes every rate limit irrelevant:** FastAPI cron/background job → fetch external API politely → cache in Postgres → the frontend only ever reads Lattice's own API. (Exceptions by design: YouTube iframe embeds, Turnstile, web push, OAuth redirects.) No third-party key ever ships to the browser; offline stays intact.

**Top 10 by value-to-effort:**

| # | API | Free tier (verified) | Strategic use in Lattice |
|---|---|---|---|
| 1 | **GitHub OAuth** | Free, unlimited | Highest-converting login for a CS audience (~1 day: clone the Google flow); later powers repo↔project integrations |
| 2 | **Web Push (VAPID)** | Free forever, no vendor | Streak/SRS nudges — the PWA + SW already exist; the retention channel |
| 3 | **Cloudflare free** | Turnstile unlimited; R2 10GB with $0 egress; CDN/WAF | Turnstile shields the AI quota from bots pre-auth; R2 for assets; CDN in front of origin |
| 4 | **Judge0 CE (self-hosted)** | GPLv3, Docker | Auto-judged coding exercises — the biggest product upgrade on the list |
| 5 | **PostHog** | 1M events + 1M flag requests + 5k replays/mo | Analytics + A/B + feature flags + replays in one vendor at $0; instrument *before* growth |
| 6 | **YouTube Data API** | 10k units/day; embeds cost 0 | Curated MIT/Stanford/CMU playlists per subject via 1-unit playlist sync; **never call `search.list` at runtime**; legally sidesteps OCW's non-commercial license |
| 7 | **Sentry** | 5k errors/mo | Already wired — set the DSN |
| 8 | **Resend → Brevo** | 3k/mo → 300/day | Transactional email (verification/reset/receipts) + weekly digest |
| 9 | **Meilisearch (self-hosted)** | MIT, full product | Typo-tolerant instant search across the curriculum (Algolia's 10k searches/mo dies under search-as-you-type) |
| 10 | **arXiv + Semantic Scholar** | Free / free key | Cached daily paper feed with TLDRs for AI/ML/Robotics subjects (later phase, garnish) |

Plus: Wikipedia summaries (glossary popovers, CC BY-SA attribution), Stack Exchange top-Q&A pitfalls (10k/day with key, attribution required), Open Library textbook panels, Godbolt "see the assembly" panel for systems subjects (self-hostable), QuickChart (self-hosted) for email/OG charts, Upptime for status monitoring.

**Traps verified — do not step in them:** MIT OCW content is CC BY-**NC**-SA (link + embed only in a monetized product — never ingest into paid content or tutor output); Piston's public API went non-commercial/auth-only Feb 2026 (self-host or use Judge0); UptimeRobot free is non-commercial-only; Stripe India is invite-only; Postmark free is 100 emails/mo; Algolia free ≈ 300 searches/day; Judge0's hosted free tiers are demo-scale; Wandbox/dictionaryapi.dev are unfunded community services.

**Payments (D1):** Razorpay for India (UPI is non-negotiable, 2% + GST) + Paddle as merchant of record globally (5% + $0.50, handles VAT/GST everywhere).

---

## 7. Multi-model AI plan

Full report with verified mid-2026 pricing and sources: [`research/research-ai-providers.md`](./research/research-ai-providers.md).

### 7.1 Architecture: thin provider layer, built on what exists
Every relevant provider (Groq, Gemini, DeepSeek, Mistral, Together, Fireworks, Cerebras, OpenRouter, HF router) is OpenAI-compatible; `call_groq_chat` is already a generic OpenAI-shaped httpx call. Build thin (~300–500 lines), don't adopt a gateway yet:

1. **Provider registry + task routes.** Callers request `"tutor.deep"` or `"quiz.generate"`, never a model. Each route is an ordered fallback chain with per-provider pricing metadata.
2. **Fallback executor.** Advance on 429/5xx/timeout/schema-failure; per-provider circuit breaker; SSE streaming end-to-end (fall back only before first token); log which rung served each request.
3. **Structured-output normalization.** One `generate_json(task, schema)` helper: native JSON-schema where supported (Gemini/OpenAI), JSON-mode + Pydantic validation + one repair retry elsewhere.
4. **Caching stack, in ROI order:** provider prompt caching (stable system+lesson prefix; Groq cached tokens are 50% off *and* rate-limit-exempt; Anthropic/OpenAI −90%) → exact-match response cache (Redis; a fixed curriculum means 30–50% hit rates on common questions, and cached answers can be human-reviewed over time — the quality ratchet) → semantic cache (pgvector, later, after exact-match proves out).
5. **Dollar-metered quotas.** Extend `ai_usage` with provider/model/dollar-cost columns; the daily quota meters **dollars, not tokens** (providers differ 100× in price). This is also the billing enforcement point for tiers.

Build-vs-buy: OpenRouter as a fallback rung + experimentation pool only (5.5% fee, no per-user budget primitives); LiteLLM SDK if adapters multiply; Portkey (now Apache-2.0) at ~50k+ MAU.

### 7.2 Task → model routing (condensed)

| Task | Primary | Fallback | Premium (paid tier) | ~Cost |
|---|---|---|---|---|
| Quick explanations | GPT-OSS-120B on Groq (speed = UX) | Llama 8B / Cerebras | Gemini 3 Flash | $0.0003 |
| Deep Socratic tutoring | Gemini 3 Flash (paid tier per D6) | Llama 3.3 70B Groq | **Claude Sonnet 5** + prompt cache | $0.0025/turn |
| Quiz generation (strict JSON) | Gemini 3 Flash structured output | GPT-OSS-120B + validate/retry | GPT-5.4-mini | $0.0044 |
| Summaries / flashcards | Gemini Flash-Lite | GPT-OSS-20B Groq | Gemini 3 Flash | ~$0.0016 |
| Study plans (DAG reasoning) | Gemini 3 Flash | DeepSeek off-peak (batch) | Claude Sonnet 5 | $0.0058 |
| Learner code review | **Claude Haiku 4.5** | Qwen3 32B Groq | Claude Sonnet 5 | $0.010 |
| Embeddings (search + cache) | text-embedding-005 ($0.006/M) | free tier embeddings | Voyage 4 | corpus ≈ $0.03 once |
| Moderation | Llama-Guard-class on Groq | OpenAI moderation (free) | — | ~$0.00003 |

Principles: latency-sensitive → Groq/Cerebras; structured output → Gemini/OpenAI; pedagogy + code → Claude (the paid-tier differentiator); batch → DeepSeek off-peak or any −50% batch API. Cost-model at post-intro Claude pricing ($3/$15) still lands premium users at well under $1/user/month.

### 7.3 Cost model & scaling
~$0.11 per *active* user/month (≈$0.03/MAU) at matrix prices before caching. **~$0–15/mo at 1k MAU** (free tiers are a launch subsidy — org-level, never per-user architecture), **~$150–200/mo at 10k**, **~$1,500–1,900/mo at 100k** with 35% cache hits. Levers in order: response caching, small-model-first cascade (escalate on "explain differently"), prompt caching, quota tiers, batch pre-generation of quiz banks.

### 7.4 Feature unlocks (sequenced)
Now: Gemini adapter (structured output + free-tier *batch* only), dollar quotas, exact-match cache. Next: Claude adapter for paid tutoring + code review; embeddings + pgvector semantic curriculum search. Then: **whiteboard/photo help** (Gemini multimodal — "where did I go wrong?" on a photographed proof; matches how CS/math learners actually get stuck), long-context document Q&A (1M-token context before any RAG build), batch quiz-bank generation. Parked: voice tutor (viable at ~$0.15/session but demand-unproven), on-device models.

### 7.5 Judge0 security spec (gap G3 — required before build)
Network-isolated runner (separate VPS/container network, no egress to internal services), FastAPI-mediated submissions only, queue + per-user daily execution quotas reusing the AI-quota pattern, CPU/memory/time caps per submission, no stdin secrets, log + rate-limit by user and IP, Turnstile on anonymous access. Exercise UX to be specced against the drawer "Focus mode" pattern before implementation.

---

## 8. Business model & growth

Full report with sources: [`research/research-business.md`](./research/research-business.md). The realistic comparable is **Boot.dev** ($6k→$110k MRR in 15 months, ~$441k MRR now, bootstrapped) and **Brilliant** ($149.88/yr, no certificates, serious learners) — not Duolingo. **Exercism** (2M users, couldn't make payroll) is the cautionary tale: build the paid tier early. **roadmap.sh** (300k+ stars, ~700k monthly visitors, ~$150/mo costs) proves the dependency graph is the strongest zero-budget growth asset in this space — and Lattice owns an interactive one.

### 8.1 Pricing (PPP-tiered, annual-default)

| Tier | US/EU | India | Tier 2 | Notes |
|---|---|---|---|---|
| Free | $0 | ₹0 | $0 | Full graph + all content + limited AI (D4) + basic SRS + guest mode |
| Premium monthly | $16/mo | ₹499/mo | ~$9/mo | Anchor, not the push |
| **Premium annual** | **$96/yr** | **₹2,999/yr** | ~$59/yr | Default-selected; undercuts Brilliant ($150) and LeetCode ($159) |
| Lifetime | $349 (launch $249) | ₹9,999 | ~$199 | With AI fair-use cap (D8) |
| Interview pack | $49 | ₹1,499 | $29 | One-time; 100% credit toward annual within 30 days |
| Teams (post-$10k MRR) | $21/seat/mo | ₹6,000/seat/yr | — | Skills-gap dashboard on the graph |
| University (later) | $12–25/student/yr | ₹300–600/student/yr | — | Free pilot semester to land; India engineering colleges are the volume play |

Premium = unlimited AI tutor/quizzes, unlimited SRS + custom decks, mastery assessments + certificates, offline content packs, personal analytics, cohort access.

### 8.2 Growth loops (no ad budget)
1. **Programmatic SEO from the graph:** every concept → a public prerendered page (definition, prerequisite mini-graph, what it unlocks, resources, one free quiz). 1,500–5,000 indexable pages from data that already exists. Needs D7 (prerendering).
2. **The graph as the shareable:** OG-image subgraph renders, "my path to ML Engineer" share links, embeddable widget.
3. **Open-source spine repo** (boundary per D3) + Show HN + Product Hunt; community PRs feed the content pipeline via the existing admin API.
4. **Public profiles** (`/@username`): mastered-constellation, verified badges, streaks — every résumé link distributes Lattice and makes certificates verifiable.
5. **Discord community** (channels per track, cohort channels); in-app community is post-$100k-MRR.
6. **Founder-led content** (weekly "how to actually learn X" mapped to graph slices) — the Boot.dev/roadmap.sh flywheel.
7. Referrals ("give a month, get a month") after billing exists.

### 8.3 Staged revenue path & metrics
- **Stage 0 → $10k MRR (months 0–15):** one track fully excellent (CS core) with mastery assessments; billing + PPP live; SRS + streaks; ≥500 indexed pages; public profiles; Discord. ~15–25k registered, ~2.5k MAU, ~1,300–2,000 subscribers.
- **$10k → $100k MRR (months 15–36):** all 4 tracks assessment-complete; interview packs; cohort "seasons" (60–90% completion vs 3–13% self-paced); Teams beachhead + 3–5 university pilots; 3,000+ indexed pages. Requires first hires (see §9 capacity).
- **Durable $1M+ ARR:** churn <3.5%/mo (annual mix helps), B2B ≥30% of revenue, and the endgame moat: Lattice profiles as the credential employers check for self-taught CS talent.

**Instrument now (PostHog, one event schema):** (1) **activation** — first concept + quiz within 24h, incl. guest→account conversion; (2) **week-4 retention** by track and country; (3) **AI-quota-hit rate** — the pre-billing conversion signal. Event names: `signup`, `first_concept_complete`, `quiz_complete`, `ai_message`, `ai_quota_hit`, `review_session`, `node_mastered`, `share_graph`, `paywall_view`.

---

## 9. The merged sequence (one founder + AI pair; each phase leaves the app shippable)

Hard dependency chains encoded here: proxy fix → any launch; job tier → email/purge/webhooks/digests; LLM service layer → Ledger UI; instrumentation → growth pushes; billing → paywall UX; dollar-cost columns → tiered quotas; question bank → assessments → certificates → B2B; prerender → pSEO; per-topic progress rows → cohorts/leaderboards; design primitives → flagship moments; onboarding → acquisition.

### Phase 0 — Launch gates (weeks 1–2)
- ✅ **Fix `TRUST_PROXY_HEADERS`** (consumed via proxy-aware `client_ip`; `forwarded-allow-ips` set in entrypoint when trusted) + **rate limiting fails closed without a shared store in production** (`RATE_LIMIT_ALLOW_INMEMORY` escape hatch). `app/core/limiter.py`, `entrypoint.sh`, `/readyz` reports `proxy_trusted`. 13 tests.
- ✅ **Background-job tier** (APScheduler, opt-in via `SCHEDULER_ENABLED`, multi-worker-safe via Postgres advisory lock; also runnable as a cron one-shot `python -m app.services.maintenance`): expired email/oauth/refresh token purge, stale-guest GC (protects active guests via progress activity), GDPR hard-purge of soft-deleted users past grace. `app/services/maintenance.py` + `scheduler.py`. 10 tests.
- ✅ **Curriculum caching:** ETag + `Cache-Control` keyed on a cheap `content_version` aggregate; conditional `If-None-Match` → 304 skips the full-tree fetch. `app/api/v1/endpoints/curriculum.py`, `crud/curriculum.py`. 6 tests. *(async-session fix for 30s-held AI DB connections deferred to Phase 1 with the LLM service layer.)*
- ⏳ Cloudflare in front: CDN + Turnstile on signup/guest entry. **(owner: needs Cloudflare account)**
- ⏳ PostHog + the §8.3 event schema. Sentry DSN set. **(owner: needs PostHog + Sentry keys)**
- ⏳ **Owner actions:** Resend creds (password reset currently logs instead of sending), backup target + one live restore drill, purge cron enabled *(or rely on the in-app scheduler above)*.
- ⏳ Design Phase A: status/track/radius/motion tokens, polish-bug sweep, `<Eyebrow>`/`<Metric>`/`<Spinner>`, touch-safe TopicStatusControl, URL-persisted curriculum state. **(next code tranche — frontend)**

### Phase 1 — Revenue + the LLM layer (weeks 3–8)
- **LLM service layer** (§7.1): registry, fallback chains, SSE, `generate_json`, dollar-cost `ai_usage` columns, exact-match cache. Gemini adapter (structured output; batch-only on free tier per D6).
- **Billing:** Paddle + Razorpay, PPP table (§8.1), entitlements schema (rail-agnostic), Premium paywall on the D4 quota boundary, `ai_quota_hit` → designed upgrade prompt.
- Design Phase B: primitive kit (Modal/Toast/Menu/SegmentedControl/EmptyState/ErrorState/ConfirmDialog), Today ribbon, quiz topic-targeting fix, offline last-good persistence, graph pinch-zoom + restyle.
- GitHub OAuth. Web push (VAPID) with the one-nudge rule.

### Phase 2 — Premium moments (weeks 8–14)
- **Onboarding wizard** (3 steps, constellation mark-what-you-know).
- **Tutor Ledger** (streamed, threaded, quota meter, per-topic history) — lands on the Phase-1 SSE layer.
- Claude adapter for paid-tier tutoring + code review. Unlock ripple, Mastery seal, ⌘K console, merged single-bar shell, mobile bottom tabs.
- Public `/roadmap` page wired to the landing CTA. Meilisearch curriculum search.
- **Soft launch:** Show HN for the open-spine repo + public roadmap (only after onboarding + proxy fix are live).

### Phase 3 — Practice & assessment moat (months 4–6)
- Judge0 self-hosted per the §7.5 security spec; exercise UX in drawer Focus mode; per-user execution quotas.
- Question-bank pipeline: batch pre-generation (DeepSeek off-peak) → human review UI (extends the existing admin API) → versioned banks. Boss-level assessments per subject on the reviewed bank.
- Per-topic progress rows: start dual-writing now (blocks cohorts/leaderboards/analytics later).
- Content-ops loop (§10): link-rot cron, quarterly review cadence, admin editing UI, community-PR intake.
- Interview-prep pack #1 (+ Interviewer mode on Claude).

### Phase 4 — Distribution engine (months 4–7, overlaps 3)
- Prerender/SSG public pages (D7) → pSEO concept pages (target ≥500 indexed by month 6) + JSON-LD.
- OG-image subgraph renders + share cards + public profiles. Content enrichment crons: YouTube playlists, textbooks, Stack Exchange pitfalls, glossary popovers.
- Discord + founder content cadence. Certificates (Open Badges) once assessments are credible.

### Phase 5 — Scale what works (months 8–12)
- Cohort "seasons." More interview packs. University pilot conversations (India first).
- Vision/whiteboard help; document Q&A; semantic cache — each behind a PostHog flag, shipped only if the daily loop metrics are healthy.
- Teams tier only after $10k MRR (D2). Revisit Portkey/LiteLLM, OTel, and the enterprise track per the old Phase-4/5 lists.

### Capacity model (gap G4 — the honest version)
One founder + AI-assisted development ships roughly **one phase per 6–8 weeks** at the scope above — *if* the not-doing list is respected. The five headlines alone are ~2+ quarters. **First hire (part-time is fine, around Phase 3): a content/assessment editor** — the question bank and content-ops loop are the bottleneck no amount of engineering removes, and they gate the credential story. Second hire (post-$10k MRR): engineer or community manager, whichever metric is weakest. Bus-factor mitigations meanwhile: OPERATIONS.md stays current, backups drilled, infra boring.

---

## 10. Content-ops (gap G1 — the moat needs a maintenance loop)

The 3.09MB hand-curated corpus is the moat and its decay is the biggest slow risk (78% of topics lack resources; 361 external links with no rot-checking; single curator). The operating loop:
- **Automated:** weekly link-rot cron (the cached-cron pattern; flags 4xx/redirects into an admin queue); staleness flags on subjects untouched for 2 quarters; CrossRef DOI resolution for citations.
- **Cadence:** quarterly review per track (one track per ~3 weeks of editor time); AI-assisted draft updates (batch, own corpus) always human-approved via the versioned admin API.
- **Community intake:** the open-spine repo accepts PRs for resources/edges/concepts; accepted PRs flow through the admin API with attribution. This turns the growth loop into a content pipeline.
- **Coverage goal:** every topic gets ≥1 curated resource by end of Phase 4 (YouTube/textbook/pitfall integrations close most of the gap mechanically).

---

## 11. Risks & mitigations

| Risk | Mitigation |
|---|---|
| Solo-capacity overrun (the meta-risk) | The §9 sequence + not-doing list; phases leave the app shippable; hire content editor at Phase 3 |
| Credential claim stays unbacked | Strict chain in Phase 3; never ship certificates on unreviewed LLM quizzes |
| Traffic spike before hardening | Phase 0 is non-negotiable and first |
| AI cost surprise | Dollar-metered quotas + caching + PostHog cost dashboards; free tiers treated as subsidy only |
| Content staleness falsifies positioning | §10 loop; staleness flags surfaced in admin |
| MoR onboarding friction (Paddle for Indian founders) | Start Paddle verification in Phase 1 week 1; Razorpay ships independently; Dodo Payments as backup MoR |
| SEO lag (3–6 months) | pSEO ships months 4–5 so organic compounds by month 9; don't gate revenue on it |
| DPDP/GST compliance (India controller) | MoR handles global tax; get one counsel review of PRIVACY.md + DPDP obligations before paid launch |

---

*Companion docs: [`research/`](./research/) (full audit + research reports, with sources) · [`IMPROVEMENT_PLAN.md`](./IMPROVEMENT_PLAN.md) (audit-remediation history; superseded on sequencing) · [`REMAINING_WORK.md`](./REMAINING_WORK.md) (tracker) · [`FEATURE_BACKLOG.md`](./FEATURE_BACKLOG.md) (historical).*
