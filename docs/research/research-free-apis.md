# Free & Generous-Free-Tier APIs for Lattice — Research Report (July 2026)

**Scope:** Free and free-tier APIs verified against current (2026) pricing/limits pages, evaluated specifically for Lattice — a prerequisite-ordered CS/AI/Robotics learning platform (React 19 + Vite PWA frontend, FastAPI + PostgreSQL backend, Groq AI tutor, JWT + Google OAuth + guest mode, PWA offline support). All limits below were checked via web search in July 2026; anything not re-verifiable is flagged.

---

## Category 1: Educational Content APIs

### 1.1 Wikipedia / Wikimedia / MediaWiki APIs
- **Provides:** Article summaries, extracts, images, search across all Wikimedia projects (Action API + REST API at api.wikimedia.org).
- **Free tier:** Free. **New in 2026:** Wikimedia deployed global per-minute rate limits across the Action API and REST API (429 on excess). Anonymous access is fine for moderate use; registering for a free API key / OAuth client on api.wikimedia.org raises limits. Heavy/high-SLA use is pushed toward Wikimedia Enterprise (which itself has a free tier, with paid tiers for volume/SLA).
- **Auth:** None for basic use; free API key recommended. Must set a descriptive `User-Agent` with contact info — spreading traffic across user agents to evade limits is a ToS violation.
- **Commercial use:** Allowed. Content is CC BY-SA — attribution + share-alike required on reproduced text.
- **Lattice use:** **Concept glossary popovers.** Every subject page in Lattice has technical terms (e.g., "Turing machine", "backpropagation", "PID controller"). Fetch the REST `page/summary` endpoint server-side, cache in Postgres (content is stable — cache for 30 days), and surface as hover-cards/popovers in lesson content. Zero AI cost (protects the Groq quota), instant perceived depth of content. FastAPI proxy endpoint + cache table = a weekend of work.

### 1.2 Wikidata (SPARQL / Linked Data)
- **Provides:** Structured knowledge graph (entities, relations) via SPARQL endpoint and Linked Data API. Free, same Wikimedia usage policy.
- **Lattice use:** Enrich the prerequisite graph with canonical concept entities (each Lattice concept maps to a Wikidata QID → multilingual labels, images, related concepts for free). Lower priority; nice for future i18n and SEO structured data.

### 1.3 Open Library (Internet Archive)
- **Provides:** Book metadata, covers, search, ISBN lookup.
- **Free tier (verified):** 1 req/s anonymous; **3 req/s if you identify with User-Agent + email**; the polite ceiling is ~100 requests per 5 minutes per IP (403s beyond). Covers API is separate and generous.
- **Auth:** None; identification via User-Agent requested.
- **Commercial use:** Allowed (it's a library service; metadata is open).
- **Lattice use:** **"Recommended textbooks" panel per subject** — SICP, CLRS, PRML, Sutton & Barto, etc. with real cover images and links. Fetch once per book, store in DB (these never change). Effectively a one-time batch job, not a runtime dependency. Very high polish-per-effort.

### 1.4 arXiv API
- **Provides:** Search/metadata for 2.4M+ papers — the canonical source for AI/ML/robotics research.
- **Free tier (verified):** Free; **max 1 request every 3 seconds, single connection** on the legacy API. Higher throughput by arrangement with arXiv support.
- **Auth:** None.
- **Commercial use:** Permitted but arXiv asks commercial projects to review ToU/brand guidelines and consider affiliation. Metadata is fine to use; paper licenses vary per-paper.
- **Lattice use:** **"Recent papers in this field" feed** on AI/ML/Robotics subject pages (e.g., cs.LG, cs.RO). Run a daily cron in FastAPI that pulls new listings per category into a table; frontend reads from your DB, never from arXiv directly. The 1-req/3s limit is irrelevant with this architecture. Pairs beautifully with the AI tutor ("ask the tutor to explain this abstract").

### 1.5 Semantic Scholar API
- **Provides:** Paper metadata, citation graphs, author data, and the killer feature: **auto-generated TLDR summaries** of papers.
- **Free tier (verified):** Public unauthenticated pool: shared 1,000 RPS across ALL users, throttled under load (practically ~100 requests/5 min for a given client). **Free API key: dedicated 1 RPS**, higher on review for research use.
- **Auth:** Free API key via form (emailed).
- **Commercial use:** API is free for research/app use under their ToS; attribution expected. The "higher limits" program targets academic projects — a commercial app at scale should confirm terms.
- **Lattice use:** Augment the arXiv feed: for each paper, attach citation counts + TLDR so learners see "influential papers" ranked, not a raw firehose. Same cached-cron architecture; 1 RPS is plenty for a daily batch of a few hundred papers.

### 1.6 CrossRef REST API
- **Provides:** DOI metadata for ~160M scholarly works.
- **Free tier (verified):** Free. Rate limits were **revised 1 Dec 2025**; the "polite pool" (add `mailto=` param) gets better, more stable limits than the anonymous public pool. Historically ~50 rps; treat current limits as "generous for polite clients."
- **Lattice use:** Back-office only — resolve DOIs to clean citations in the content admin (H11 content admin API already exists in-tree). Low priority.

### 1.7 YouTube Data API v3
- **Provides:** Video/playlist/channel metadata and search.
- **Free tier (verified 2026):** **10,000 quota units/day per Google Cloud project**, free, no card. `search.list` costs 100 units AND there is a separate cap of ~100 search calls/day (403 beyond it even with units left). `videos.list`/`playlistItems.list` cost 1 unit each. Quota resets midnight PT. (Dec 2025 change lowered `videos.insert` to ~100 units — irrelevant for Lattice.) **Embedding videos via the iframe player costs zero quota.**
- **Auth:** API key (server-side).
- **Commercial use:** Allowed under YouTube API ToS; you must not download videos, must use official player, must show YouTube branding.
- **Lattice use:** **Curated lecture playlists per subject.** MIT OCW, Stanford Online, CMU, 3Blue1Brown all publish full courses on YouTube. Admin picks playlist IDs per subject; a weekly cron syncs titles/thumbnails/durations (1 unit per 50 videos via `playlistItems.list` — trivial); frontend embeds the official player. Avoid runtime `search.list` entirely — that's the quota trap. This is the single cheapest way to attach world-class video to all 29 subjects **without licensing issues**, because embedding is explicitly permitted while re-hosting is not.

### 1.8 Project Gutenberg / Gutendex
- **Provides:** 70k+ public-domain books. No official API; **Gutendex** is the de-facto free JSON API (open source, self-hostable).
- **Lattice use:** Marginal for CS (public domain = pre-1930s). Skip.

### 1.9 MIT OCW / OSSU / freeCodeCamp — LICENSING, NOT APIs
- **MIT OCW (verified):** CC BY-NC-SA. **NonCommercial is a hard constraint**: "open to all except for-profit entities who charge a fee for access to educational materials." If Lattice monetizes (which is the plan), you **cannot host/paywall OCW materials or derivatives**. You CAN link out to OCW and embed their YouTube videos via the official player (embedding uses YouTube's ToS, and OCW's channel allows embedding). Strategy: *link and embed, never copy*.
- **OSSU:** The GitHub repo (curriculum structure) is MIT-licensed — you may freely use its course sequencing as inspiration/attribution — but each linked course keeps its own license.
- **freeCodeCamp:** The main repo (code + curriculum challenges) is BSD-3-Clause — permissive, commercial use OK with attribution. Their News/publication articles are individually licensed (generally CC BY-NC-ND or author-owned) — don't republish those.
- **Lattice use:** Model curricula (already done — Lattice is "modeled on MIT/Stanford/CMU/OSSU"), attribute clearly, link out. Never ingest OCW PDFs/notes into paid content or the AI tutor's served output.

### 1.10 Stack Exchange API
- **Free tier (verified):** 300 requests/day per IP without a key; **10,000/day with a free registered app key**. Quota + backoff headers must be respected.
- **Auth:** Free app registration (key in query string).
- **Commercial use:** API access is free including commercial apps, BUT all content is **CC BY-SA 4.0** — you must attribute the question/author and link back, and derivative presentations inherit share-alike.
- **Lattice use:** **"Common pitfalls" widget**: per concept, show the 3–5 top-voted Stack Overflow Q&As (title + score + link), synced weekly by tag/search into your DB. Learners love seeing real-world confusion points. 10k/day is far more than a weekly sync needs.

### 1.11 GitHub REST API
- **Free tier (verified):** 60 req/hr unauthenticated; **5,000 req/hr authenticated** (PAT/OAuth app); GitHub tightened unauthenticated limits in 2025 — always authenticate server-side.
- **Lattice use:** Two distinct wins: (a) **project ideas per subject** — surface curated repos ("build-your-own-x", "awesome-" lists, trending repos in relevant topics) as capstone inspiration, synced daily; (b) see GitHub OAuth in Category 4 — the bigger prize.

### 1.12 DevDocs
- **Provides:** Aggregated API documentation browser; open source (freeCodeCamp-maintained), self-hostable. No hosted API — it's an app, and the underlying scraped docs retain upstream licenses.
- **Lattice use:** Don't integrate; just deep-link (`devdocs.io/python/...`) from lessons as a "reference" affordance. Zero effort.

---

## Category 2: Code Execution & Practice

This is the highest-value product gap: Lattice teaches CS but (per the stack description) has quiz/tutor, not in-browser coding practice.

### 2.1 Judge0 CE — **the recommended engine**
- **Provides:** Sandboxed compile+run for 60+ languages, submission queue, time/memory limits, stdin/expected-output judging — purpose-built for exactly this.
- **Free options (verified):** (a) **Self-host — GPLv3, free, Docker Compose**, runs fine next to the existing FastAPI/Postgres stack; (b) Sulu platform: 20K free submissions on signup (starter credit, not a monthly grant — verify before relying on it); (c) RapidAPI Basic plan: free but a small daily submission cap (historically ~50/day) — demo-only.
- **Auth:** None self-hosted (put it behind your backend); key-based on Sulu/RapidAPI.
- **Commercial use:** GPLv3 self-host is fine for a SaaS (you're not distributing the binary; even if you were, GPL permits commercial use).
- **Lattice use:** **In-app coding exercises with auto-judging** — "implement merge sort, pass the hidden tests" inside each subject. This converts Lattice from a reading/quiz platform into a practice platform, the single biggest driver of retention and willingness-to-pay in this market (LeetCode/Exercism moat). Self-host on a small VPS; route submissions through FastAPI (reusing the existing per-user quota pattern from the AI cost quotas). Effort: days, not weeks — Judge0's API is a clean async submit/poll model.

### 2.2 Piston (emkc.org) — **TRAP as a hosted API**
- **Verified:** As of **Feb 15, 2026 the public API is no longer open** — authorization must be requested via Discord, is granted only for **non-commercial**, low-volume, educational use, at 5 req/s. A monetized Lattice does not qualify.
- **However:** Piston itself is MIT-licensed and excellent **self-hosted** — a lighter-weight alternative to Judge0 (execution only, no judging logic; you'd write test-running yourself).
- **Verdict:** Self-host only. Prefer Judge0 (built-in judging).

### 2.3 Wandbox
- **Verified:** Free, no auth, 35+ languages, still up in 2026. But it's a hobby/community service: no SLA, no rate-limit contract, no commercial terms. **Deprecation/availability risk — do not build a paid product feature on it.** Fine for internal prototyping of the exercises UX before Judge0 is deployed.

### 2.4 Godbolt Compiler Explorer API
- **Verified:** Free REST API (`/api/compilers`, `/api/compiler/:id/compile`), "very simple and very high" per-IP limits, no auth today (docs warn auth/rate limiting may come). Donation-funded.
- **Lattice use:** A genuinely differentiating feature for the systems-programming subjects: an **"see the assembly" panel** in Computer Architecture / Compilers lessons — send a C snippet, render the asm mapping. Cache identical snippet results server-side and keep volume polite (or self-host — it's open source, BSD-2). Medium effort, high wow-factor for exactly Lattice's audience.

---

## Category 3: Utility APIs

### 3.1 Free Dictionary API (dictionaryapi.dev)
- **Verified:** Free, no key, no enforced rate limits (docs ask you to cache). Community-run single-maintainer project → availability risk; cache aggressively or mirror.
- **Lattice use:** Low value — Wikipedia summaries (1.1) cover technical vocabulary better. Skip or use only as fallback.

### 3.2 Translation: LibreTranslate & MyMemory
- **LibreTranslate (verified):** Self-hosted = unlimited & free (AGPL-3.0 — fine if you run it unmodified as a separate service; modifications must be shared). Hosted portal requires a paid API key; the public instance is throttled (~20–80 calls/min, 2,000 chars/call).
- **MyMemory (verified):** Free anonymous with a small daily character cap; adding `de=email` raises it ~10x (sources cite up to ~50K chars/day / 500K chars/mo). MT quality mediocre.
- **Lattice use:** Don't translate at runtime. If/when i18n matters (India → Hindi et al.), do **build-time translation of static UI strings** with a self-hosted LibreTranslate pass + human review. Runtime translation of lessons would wreck quality and the Technical Luxe polish. Low priority now.

### 3.3 QuickChart
- **Provides:** Chart-image generation from a URL (Chart.js config → PNG). Hosted free tier is rate-limited for non-commercial-ish community use; **open source and self-hostable (single Docker container)**.
- **Lattice use:** Not for the app UI (React already renders charts) — use it for **charts inside emails and web-push/social images**: weekly progress digest emails with a real progress chart, OG share cards ("I finished Algorithms on Lattice"). Self-host to avoid limits.

### 3.4 Shields.io
- Free badge service, open source. **Lattice use:** trivial — repo README, maybe embeddable "Lattice profile" badges for users' GitHub READMEs (a cheap growth loop: learners advertise their streaks). Consider generating your own SVG badges in FastAPI instead (zero dependency, same effort).

### 3.5 Math rendering
- **Not an API problem:** use **KaTeX** (MIT, client-side, fast, self-hosted assets — CSP-friendly and offline-PWA-friendly) for LaTeX in lessons/quizzes. MathJax v3 if you need broader LaTeX coverage. Never use remote render APIs (latency + external dependency + breaks offline mode).

### 3.6 CS News/Feeds: HN Algolia, Dev.to, Lobsters
- **HN Algolia API (verified):** free, no key, **10,000 requests/hour** — effectively unlimited for a cached feed.
- **Dev.to (Forem) API:** free with API key for authenticated ops; public article endpoints keyless. Lobsters: free public JSON endpoints (`/hottest.json`), no auth, be polite.
- **Lattice use:** **"Pulse" sidebar/feed** — top HN/Lobsters stories filtered by subject-relevant keywords (compilers, ML, robotics), refreshed by a 15-min cron into Postgres. Makes the app feel alive daily, encourages habitual opens (the metric that matters for a streak-based learning product). Effort: ~1 day.

---

## Category 4: Growth & Infrastructure Free Tiers

### 4.1 Web Push (VAPID) — **free forever, no vendor**
- Web Push is an open standard: generate a VAPID keypair, use `pywebpush` in FastAPI, and browsers' push services (FCM endpoint for Chrome, Mozilla's for Firefox, Apple's for Safari/iOS PWAs) deliver **for free, unlimited, no account with anyone**. Lattice is already a PWA with a service worker — 90% of the plumbing exists.
- **Lattice use:** Streak reminders, spaced-repetition quiz nudges ("your Algorithms review is due"), new-content announcements. Push notifications are the highest-leverage free retention tool available to a PWA. Mind the existing SW gotcha (never cache /api) when adding the push handler.

### 4.2 Email: Brevo vs Resend vs Postmark (verified July 2026)
- **Brevo:** **300 emails/day free** (~9,000/mo) — the largest free volume; includes marketing + transactional; Brevo branding on free tier.
- **Resend:** **3,000 emails/mo free** (100/day) — best DX (clean API, React Email templates), no branding.
- **Postmark:** free tier is **100 emails/mo** — integration-testing only. **Trap** if you expected a usable free tier.
- **Recommendation:** Resend for transactional (verification, password reset, receipts — DX and deliverability), moving to Brevo if the weekly-digest volume outgrows 3K/mo. Both are card-free signups.

### 4.3 Analytics: PostHog / Umami / Plausible (verified)
- **PostHog:** **1M events/mo free, every month**, plus 5K session replays/mo, **1M feature-flag requests/mo**, 1-year retention, unlimited seats. Notably stable free tier (Mixpanel cut theirs to 1M in late 2025). This covers analytics + A/B tests + replays + flags in one vendor at $0 for a long time.
- **Umami:** self-host 100% free (MIT, full product); Umami Cloud has a free tier (recent sources: up to 1M events/mo).
- **Plausible:** Community Edition self-host free but feature-gated vs. cloud (funnels etc. withheld).
- **Recommendation:** PostHog cloud free tier. Feature flags alone (gradual rollouts of the new code-exercise feature) justify it; session replays will find UX friction in the prerequisite-graph navigation.

### 4.4 Error tracking: Sentry
- **Verified:** Developer plan free forever — **5,000 errors/mo, 1 user**, tracing included, 30-day retention; hard-stops (drops events) at the cap, never charges. Fine for Lattice's current scale; **GlitchTip** (open source, Sentry-SDK-compatible) is the self-host escape hatch if 1 seat becomes limiting.
- **Lattice use:** Wire `sentry-sdk` (FastAPI integration) + `@sentry/react` now — an afternoon of work that pays for itself on the first production incident.

### 4.5 Search: Meilisearch / Typesense / Algolia (verified)
- **Meilisearch:** self-host **free, full product** (MIT); Cloud has **no free tier** ($30/mo, 14-day trial) — self-host is the play.
- **Typesense:** self-host free (GPL); cloud paid.
- **Algolia:** free Build plan: **10K searches/mo + 1M records** — fine for early traffic, but 10K searches ≈ 300/day; a search-as-you-type box burns that fast (each keystroke = a query). **Soft trap** for instant-search UX.
- **Recommendation:** Self-hosted **Meilisearch** (one small container, typo-tolerant instant search across 29 subjects' concepts/lessons). Search-as-you-type across the curriculum + prerequisite graph is a flagship UX moment for a "Technical Luxe" product.

### 4.6 Uptime monitoring — **UptimeRobot trap**
- **Verified:** UptimeRobot free plan (50 monitors, 5-min interval) has been **non-commercial-use-only since Oct 2024** per their ToS. A revenue-seeking Lattice violates it.
- **Alternatives:** **Upptime** (open source, runs entirely on free GitHub Actions + a public status page repo — genuinely free for commercial use) or Better Stack's free tier (10 monitors, 3-min checks). Recommendation: Upptime.

### 4.7 Cloudflare free tier (verified)
- **Free plan includes:** global CDN + DNS + free SSL + basic WAF/DDoS on the site; **Turnstile CAPTCHA free (unlimited challenges, 20 widgets)**; **R2 object storage 10GB free with $0 egress forever**; Workers 100K req/day; Pages hosting.
- **Lattice use (three concrete wins):**
  1. **Turnstile on signup + guest-mode entry** — directly protects the Groq AI quota from bot abuse (complements the H3 per-user cost quotas with a pre-auth gate).
  2. **R2 for static assets/content images** — zero egress means the PWA's cached assets cost nothing to serve at scale.
  3. Free CDN/WAF in front of the FastAPI origin.

### 4.8 OAuth: GitHub (and more)
- **GitHub OAuth is free and unlimited** — and for a CS-learning audience, GitHub login will convert *better* than Google. The backend already has the OAuth pattern (Google) to clone. Bonus: with `read:user` scope you get the user's GitHub profile for the project-ideas feature; later, "connect repo to capstone project" becomes a deep integration. Also free: Discord OAuth (community angle), Apple (only needed if you ship to the App Store — $99/yr dev account, so not free).

---

## Category 5: Payments & Monetization Rails (no fixed cost)

| Rail | Model | Cost | India seller? | Global buyers? | Tax handling |
|---|---|---|---|---|---|
| **Stripe** | PSP | ~2.9% + 30¢, $0 fixed | **TRAP: invite-only since May 2024** — Indian businesses cannot self-serve sign up (verified July 2026). Workaround: US LLC via Stripe Atlas (invite-friction too) | Yes | You handle VAT/GST yourself |
| **Razorpay** | PSP (not MoR) | 2% + GST domestic; 3% + GST intl cards (real cost ~5% after FX spread); $0 fixed | **Yes — built for India**, instant onboarding, UPI/netbanking/wallets | International cards supported but settlement friction | You handle taxes |
| **Lemon Squeezy** | **MoR** | 5% + $0.50 (+1.5% intl card, +0.5% subscription, +1% non-US payout) | Reported onboarding delays/rejections for Indian merchants | Yes | MoR handles global sales tax/VAT |
| **Paddle** | **MoR** | 5% + $0.50 | Yes (payouts to Indian bank/Payoneer); web-only SaaS/digital | Yes | MoR handles global sales tax/VAT |
| (newer) Dodo Payments / Playto | MoR, India-focused | ~4–5% | Purpose-built for Indian founders | Yes | MoR |

**Strategic recommendation for Lattice (Indian owner, global ambition):**
- **Domestic India:** Razorpay — UPI is non-negotiable for Indian consumers, and 2% + GST with zero fixed cost is the market rate.
- **Global:** a Merchant of Record — **Paddle** first choice (cleaner Indian-founder onboarding track record than Lemon Squeezy; Lemon Squeezy is now Stripe-owned, and its long-term standalone future is a mild risk). The MoR's ~5% premium over Stripe's ~3% literally buys you out of registering for EU VAT, UK VAT, and US sales tax — worth it until well past $500K ARR.
- **Do not plan around Stripe directly** unless/until an invite or a US entity exists.

---

## Top 10 by Value-to-Effort for Lattice

1. **GitHub OAuth** — free, ~1 day (clone the Google OAuth flow), highest-converting login for a CS audience, unlocks future repo integrations.
2. **Web Push via VAPID** — free forever with no vendor; PWA + service worker already exist; streak/spaced-repetition nudges are the retention lever.
3. **Cloudflare free (Turnstile + R2 + CDN)** — Turnstile directly defends the paid Groq quota; R2's zero egress future-proofs asset costs; near-zero code.
4. **Self-hosted Judge0** — the biggest *product* upgrade on this list: real auto-judged coding exercises; days of effort, GPLv3-clean for SaaS.
5. **PostHog free tier** — 1M events + feature flags + session replays at $0; instrument before growth, not after.
6. **YouTube Data API** — attach MIT/Stanford/CMU lectures to all 29 subjects via cached playlist sync + free embeds; sidesteps OCW's NC license.
7. **Sentry free plan** — 5K errors/mo; an afternoon to integrate; the first prevented outage pays for it.
8. **Resend (→ Brevo at volume)** — transactional email + weekly progress digests; 3K/mo free covers early scale.
9. **HN Algolia + Dev.to + Lobsters feed** — a "Pulse" tab in ~1 day; drives the daily-open habit; 10K req/hr keyless.
10. **arXiv + Semantic Scholar** — cached daily paper feed with TLDRs for AI/ML/Robotics subjects; unique depth signal vs. competitors.

**Honorable mentions:** Wikipedia summaries (glossary popovers), Stack Exchange pitfalls widget, Open Library textbook panels, self-hosted Meilisearch (curriculum instant-search), Godbolt asm panel for systems subjects.

---

## Trap List (free tiers that bite)

| API | The trap |
|---|---|
| **MIT OCW content** | CC BY-**NC**-SA — hosting/paywalling OCW materials in a monetized Lattice is a license violation. Link + embed YouTube only. |
| **Piston public API (emkc.org)** | Since Feb 2026: authorization-only, explicitly **non-commercial**. Self-host instead. |
| **UptimeRobot free** | Non-commercial use only since Oct 2024 — a monetizing Lattice violates ToS. Use Upptime. |
| **Stripe (India)** | Invite-only for Indian businesses since May 2024. Don't architect billing around it. |
| **Postmark free** | 100 emails/mo — a rounding error, not a tier. |
| **Algolia Build plan** | 10K searches/mo ≈ 300/day; instant-search burns it in days. Self-host Meilisearch. |
| **Meilisearch Cloud** | No free tier at all ($30/mo) — "free" means self-hosted only. |
| **YouTube `search.list`** | 100 units/call + separate ~100-calls/day cap — never call it at runtime; sync playlists with 1-unit endpoints. |
| **Judge0 on RapidAPI free** | Tiny daily submission cap; Sulu's 20K is a signup credit, not monthly. Self-host for production. |
| **Wandbox / dictionaryapi.dev** | Unfunded community services, no SLA, real deprecation risk — prototype-only. |
| **MyMemory** | Small character caps + mediocre MT quality — not production i18n. |
| **LibreTranslate** | AGPL-3.0 — fine run as-is, but modifications must be open-sourced; hosted API is paid. |
| **Semantic Scholar unauthenticated** | Shared global pool that throttles unpredictably — always use the free key + server-side cache. |
| **Wikimedia 2026 rate limits** | New global per-minute limits; UA-rotation to evade them is a ToS violation. Identify + cache. |

---

## Architectural note (applies to nearly everything above)

Almost every recommended integration follows one pattern that fits Lattice's existing stack: **FastAPI cron/background job → fetch external API politely → cache in Postgres → frontend reads only Lattice's own API**. This (a) makes every third-party rate limit irrelevant, (b) keeps the PWA offline-capable, (c) respects the service-worker rule of never caching `/api` while still serving fresh cached-in-DB content, and (d) means no external API key ever ships to the browser. The only exceptions are client-side by design: YouTube iframe embeds, Turnstile, web push, and OAuth redirects.

## Sources (verified July 2026)
- Judge0: rapidapi.com/judge0-official, platform.sulu.sh/apis/judge0, github.com/judge0/judge0
- Piston: github.com/engineer-man/piston (readme — API access policy, Feb 2026)
- YouTube quotas: developers.google.com/youtube/v3/determine_quota_cost; getphyllo.com; socialcrawl.dev
- Semantic Scholar: semanticscholar.org/product/api; api.semanticscholar.org/api-docs
- Stack Exchange: docs.stack-ft.com/ratelimits; rollout.com integration guide
- GitHub: docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api; github.blog changelog 2025-05-08
- Wikimedia: mediawiki.org/wiki/Wikimedia_APIs/Rate_limits; foundation.wikimedia.org API Usage Guidelines
- MIT OCW: ocw.mit.edu/pages/privacy-and-terms-of-use; mitocw.zendesk.com requirements-of-use
- arXiv: info.arxiv.org/help/api/tou.html
- CrossRef: crossref.org/blog/announcing-changes-to-rest-api-rate-limits (Dec 2025)
- Open Library: openlibrary.org/developers/api; github.com/internetarchive/openlibrary issue #10585
- Email: resend.com/blog/new-free-tier; help.brevo.com free-plan FAQ; buildmvpfast.com/api-costs/email
- PostHog: posthog.com/pricing; Sentry: sentry.io/pricing
- Search: algolia.com service limits; meilisearch.com/blog/algolia-pricing
- UptimeRobot: uptimerobot.com/pricing; stillup.org free-plan limits (non-commercial clause)
- Cloudflare: developers.cloudflare.com/turnstile/plans; workers.cloudflare.com/plans
- Payments: support.stripe.com (India invite-only); razorpay.com/blog pricing; docs.lemonsqueezy.com/help/getting-started/fees; playto.so India MoR comparisons
- Translation: mymemory.translated.net/doc/usagelimits.php; portal.libretranslate.com
- HN Algolia: hn.algolia.com/api; Compiler Explorer: github.com/compiler-explorer/compiler-explorer/blob/main/docs/API.md
- Dictionary: dictionaryapi.dev; Wandbox: github.com/srz-zumix/wandbox-api
