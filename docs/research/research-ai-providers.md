# Multi-Provider AI Strategy for Lattice
**Research date: 2026-07-18.** All pricing verified via web search against provider pricing pages and mid-2026 aggregators (pricepertoken.com, aipricing.guru, cloudzero, tokenmix, costbench). Prices are USD per 1M tokens (input / output) unless noted. The landscape moves monthly — re-verify before contract-level commitments.

---

## 1. Provider Landscape (verified mid-2026)

### 1.1 Summary table

| Provider | Flagship / relevant models | Price (in/out per 1M) | Free tier | OpenAI-compatible? |
|---|---|---|---|---|
| **Groq** (current) | Llama 3.1 8B; Llama 3.3 70B; Llama 4 Scout; GPT-OSS-20B/120B; Qwen3 32B; Kimi K2; Whisper turbo | 8B $0.05; 70B $0.59/$0.79; Scout $0.11/$0.34; OSS-20B $0.075/$0.30; OSS-120B $0.15/$0.60; Qwen3-32B $0.29/$0.59; Kimi K2 $1.00/$3.00 | Yes, no card: 30 RPM, 6K–30K TPM, 1K–14.4K req/day (8B most permissive at 14.4K RPD). Dev tier: ~10x limits + 25% token discount | **Yes** (chat/completions; Lattice already uses it this way) |
| **Google Gemini** | Gemini 3 Flash (preview); Gemini 3.5 Flash; Gemini 3.1 Flash-Lite; Gemini 3.1 Pro; 2.5 Flash/Flash-Lite (legacy) | 3 Flash $0.50/$3.00; 3.5 Flash $1.50/$9.00 (sources conflict, some cite $0.75/$4.50 — verify); 3.1 Flash-Lite $0.25/$1.50; 3.1 Pro $2.00/$12.00; 2.0 Flash-Lite $0.075/$0.30 | **Best free tier of any frontier lab**: 3 Flash ~10 RPM / 250K TPM / 1,500 req/day; Pro-class 5 RPM / 50 req/day; free embeddings (text-embedding-004). Caveat: free-tier data may be used for training | **Yes** (official OpenAI-compat endpoint) plus native SDK |
| **OpenAI** | GPT-5.4 (+mini/nano); GPT-5.6 family "Sol/Terra/Luna" (GA July 9 2026, 1M ctx); gpt-4o-mini-transcribe | 5.4 $2.50/$15; 5.4-mini $0.75/$4.50; 5.4-nano $0.20/$1.25; 5.6 Sol $5/$30, Terra $2.50/$15, Luna $1/$6. Cached input 10% of price; batch −50% | No meaningful free tier | Native (it *is* the standard) |
| **Anthropic Claude** | Opus 4.8; Sonnet 5 (intro pricing); Sonnet 4.6; Haiku 4.5 | Opus 4.8 $5/$25; Sonnet 5 $2/$10 intro until Aug 31 2026 (then $3/$15); Sonnet 4.6 $3/$15; Haiku 4.5 $1/$5. Prompt-cache reads −90%; batch −50%; 1M ctx no surcharge on Opus/Sonnet | No free API tier | Partial (OpenAI SDK compat layer; native SDK preferred for caching/structured tools) |
| **DeepSeek** | V4 family (V3/R1 consolidated into V4 April 2026; V4 Flash = thinking mode) | Legacy anchor: V3 $0.14/$0.28, R1 $0.55/$2.19; cache reads $0.014; **off-peak 50–75% off (16:30–00:30 GMT)** | No free tier, but cheapest paid frontier-adjacent tokens | **Yes** |
| **Mistral** | Large 3; Medium 3; Small 3; Ministral 3B; Codestral | Large $2/$6; Medium 3 $0.40/$2.00; Small 3 $0.10/$0.30; Ministral 3B $0.04/$0.04 | La Plateforme free experimentation tier (~1B tokens/mo, rate-limited); EU data residency | **Yes** |
| **OpenRouter** (aggregator) | 300+ models incl. 23–28 `:free` variants (DeepSeek V4 Flash, Llama 3.3 70B, Gemma 4 27B, GPT-OSS-120B, Qwen3 Coder…) | Pass-through provider rates + **5.5% credit-purchase fee**; BYOK free for first 1M req/mo then 5% | Free models: ~20 RPM, 50 req/day at $0 balance; **1,000 req/day after one-time $10 credit purchase** | **Yes** (single OpenAI-style API for everything) |
| **Together AI** | Llama 3.3 70B; DeepSeek V4 Pro; Kimi K2.6; GLM 5.1; Qwen 3.6 Plus; MiniMax M2.7 | 70B $1.04 flat; DS V4 Pro $2.10/$4.40; Kimi K2.6 $1.20/$4.50; Qwen3.6+ $0.50/$3.00; MiniMax $0.30/$1.20; GPT-OSS-120B $0.15/$0.60 | Trial credits only | **Yes** |
| **Cerebras** | GPT-OSS-120B; GLM-4.7; Llama/Qwen at 1,800–2,600 tok/s | GPT-OSS-120B $0.35/$0.75; GLM-4.7 $2.25/$2.75 | **1M tokens/day free, no card** (30 RPM, 60–100K TPM, 8K ctx cap on free) | **Yes** |
| **Fireworks AI** | Same OSS catalog; often cheapest serverless | DeepSeek V4 $1.74/$3.48; Kimi K2.6 $0.95/$4.00; Llama 3.3 70B $0.90 flat; GPT-OSS-120B $0.15/$0.60; 50%-off cached input | Trial credits only | **Yes** |
| **Hugging Face Inference Providers** | Router over ~10 providers (Groq, Cerebras, Together, Fireworks…), 200+ models | Pass-through at provider rates, **no markup** | $0.10/mo credits free; PRO $9/mo → $2/mo credits (evaluation-scale only) | **Yes** (router is OpenAI-compatible) |

### 1.2 Adjacent modalities (verified)
- **Embeddings**: Google `text-embedding-005` **$0.006/1M** (cheapest, and text-embedding-004 is free on Gemini free tier); OpenAI `text-embedding-3-small` $0.02; Voyage 4-lite $0.02 / voyage-4 $0.06; Cohere embed-v4 $0.12; `gemini-embedding-001` $0.15.
- **STT**: Groq Whisper-large-v3-turbo **~$0.0006/min** (~$0.04/hr — effectively free at Lattice's scale); OpenAI gpt-4o-mini-transcribe $0.003/min; Deepgram Nova-3 $0.0036/min.
- **TTS**: standard cloud voices ~$4/M chars; mainstream neural $12–22/M; Cartesia Sonic 3 ~$35/M; ElevenLabs ~$50/M; Deepgram Aura ~$0.036/min.

### 1.3 Strategic reads
- **Everything relevant is OpenAI-compatible now.** Groq, Gemini, DeepSeek, Mistral, Together, Fireworks, Cerebras, OpenRouter, and the HF router all speak the chat-completions dialect Lattice already implements in `backend/app/api/v1/endpoints/ai.py` (`call_groq_chat` is a generic httpx POST to an OpenAI-shaped endpoint). The abstraction cost is low.
- **The free-tier stack is enormous at Lattice's stage**: Groq free/dev tier + Gemini 1,500 req/day + Cerebras 1M tokens/day + OpenRouter free models (1,000 req/day after $10) + Mistral ~1B tokens/mo. A sub-1k-MAU product can run **near-$0** on a rotation of these — but free tiers are org-level, not per-user, so they are a launch subsidy, not an architecture.
- **Open-weight mid-tier models (GPT-OSS-120B, Llama 3.3 70B, Qwen3) are the price floor** at $0.15–0.60/M input across four providers — this is the workhorse band for tutoring.
- **Gemini Flash-class is the best price/quality for structured output** (native JSON schema enforcement, thinking levels, huge free tier). **Claude Sonnet 5 at intro $2/$10 is the premium teaching model** — best-in-class pedagogy/Socratic behavior, 90% prompt-cache discount fits the repeated-system-prompt tutor pattern perfectly.
- **DeepSeek off-peak (50–75% off)** is a real lever for batch jobs (pre-generating quiz banks, summaries) if scheduled in the 16:30–00:30 GMT window — which conveniently overlaps US daytime.

---

## 2. Task → Model Routing Matrix

Token assumptions per interaction are shown so cost math is auditable. "Primary" optimizes price/quality; "cheap fallback" is what the cascade or free tier degrades to; "premium" is what paid-plan users or hard queries escalate to.

| Task | Typical tokens (in/out) | Primary | Cheap fallback | Premium | Cost per interaction (primary) |
|---|---|---|---|---|---|
| **Quick explanations** ("what's a B-tree?") | 600 / 400 | GPT-OSS-120B on Groq ($0.15/$0.60) — fast TTFT matters most here | Llama 3.1 8B on Groq ($0.05) or Cerebras free tier | Gemini 3 Flash ($0.50/$3.00) | **~$0.0003** |
| **Deep Socratic tutoring** (multi-turn, context-heavy) | 2,000 / 500 per turn | Gemini 3 Flash — good pedagogy, cheap long context, auto context caching | Llama 3.3 70B on Groq ($0.59/$0.79) | **Claude Sonnet 5** ($2/$10 intro) with prompt caching (system prompt + subject context cached at −90%) | **~$0.0025/turn**; premium ~$0.011/turn cached |
| **Quiz generation** (5 MCQs, strict JSON) | 1,500 / 1,200 | **Gemini 3 Flash with JSON-schema structured output** — best schema adherence per dollar; retries kill cheap-model savings | GPT-OSS-120B on Groq w/ JSON mode + Pydantic validation + 1 retry | GPT-5.4-mini ($0.75/$4.50) for exam-grade item quality | **~$0.0044** |
| **Summarization** (lesson → key points) | 3,000 / 500 | Gemini 3.1 Flash-Lite ($0.25/$1.50) | Llama 3.1 8B Groq | Gemini 3 Flash | **~$0.0015** |
| **Flashcard generation** (JSON cards) | 1,500 / 800 | Gemini 3.1 Flash-Lite structured output | GPT-OSS-20B Groq ($0.075/$0.30) | Gemini 3 Flash | **~$0.0016** |
| **Study-plan generation** (reasoning over prereq DAG) | 2,500 / 1,500 | Gemini 3 Flash (medium thinking) | DeepSeek V4 (off-peak batch pre-generation) | Claude Sonnet 5 — plan coherence is a retention feature | **~$0.0058** |
| **Code review of learner projects** | 4,000 / 1,200 | **Claude Haiku 4.5** ($1/$5) — Claude models are the strongest code reviewers per dollar | Qwen3 32B on Groq ($0.29/$0.59) | Claude Sonnet 5 ($2/$10) | **~$0.010** |
| **Embeddings** (semantic search over 29-subject curriculum) | corpus ~5M tok one-time; queries ~50 tok | Google `text-embedding-005` ($0.006/M) | text-embedding-004 (free tier) | Voyage voyage-4 ($0.06) if retrieval quality gates UX | corpus **$0.03 one-time**; queries negligible |
| **Content moderation** (user prompts, community content) | 500 / 50 | Llama Guard / 8B-class on Groq ($0.05) | OpenAI moderation endpoint (**free**) | Gemini 3.1 Flash-Lite as classifier | **~$0.00003** |

Routing principles baked into the matrix:
1. **Latency-sensitive + simple → Groq/Cerebras** (LPU/wafer speed is a UX feature for a tutor; 300–2,600 tok/s makes streaming feel instant).
2. **Structured output → Gemini or OpenAI**, which enforce JSON schemas server-side; open models on Groq need validate-and-retry loops.
3. **Pedagogy and code → Claude**, the differentiated quality tier worth paying for on paid plans.
4. **Batch/pre-generation → DeepSeek off-peak or any provider's 50% batch API.**

---

## 3. Architecture: from Groq client to provider abstraction

### 3.1 What exists
`ai.py` already has the right bones: server-side model resolution (`settings.resolve_ai_model`), server-injected system prompt, per-user daily request+token quotas (H3), bounded prompts/outputs, and a generic OpenAI-shaped `call_groq_chat(messages, model, max_tokens)` over httpx. That function is one parameter away from being provider-generic.

### 3.2 Target design (incremental, ~4 steps)

**Step 1 — Provider registry + logical model names.**
```python
@dataclass(frozen=True)
class Provider:
    name: str          # "groq" | "gemini" | "anthropic" | ...
    base_url: str      # OpenAI-compatible /chat/completions endpoint
    api_key_env: str
    price_in: float    # $/1M — powers quota accounting in real dollars
    price_out: float
    supports_json_schema: bool
    rpm_limit: int | None

ROUTES: dict[str, list[ModelRef]] = {
    "tutor.quick":   [("groq", "openai/gpt-oss-120b"), ("cerebras", "gpt-oss-120b"), ("gemini", "gemini-3.1-flash-lite")],
    "tutor.deep":    [("gemini", "gemini-3-flash"), ("groq", "llama-3.3-70b-versatile"), ("anthropic", "claude-sonnet-5")],
    "quiz.generate": [("gemini", "gemini-3-flash"), ("groq", "openai/gpt-oss-120b")],
    ...
}
```
Callers ask for a *task route* ("quiz.generate"), never a provider model — exactly the pattern the existing `resolve_ai_model` established, extended one level. Because every provider in the plan is OpenAI-compatible, `call_groq_chat` becomes `call_chat(provider, ...)` with base_url+key swapped; only Anthropic warrants its native SDK (for 90% prompt caching), and Gemini's OpenAI-compat endpoint covers the rest.

**Step 2 — Fallback chain executor.** Iterate the route list; on 429, 5xx, timeout, or schema-validation failure, advance to the next entry. Add a per-provider circuit breaker (open after N failures/60s, half-open probe) so an outage doesn't add serial timeout latency. Log which rung served each request — this telemetry later drives routing tuning. Keep streaming: all chat-completions providers stream SSE the same way; fall back only on errors *before first token* (mid-stream failures return a truncation notice rather than restarting on a new provider).

**Step 3 — Structured output normalization.** One `generate_json(task, schema: type[BaseModel])` helper: providers with native JSON-schema support (Gemini, OpenAI) get the schema in the request; others (Groq OSS models) get JSON mode + schema-in-prompt, then Pydantic validation with one repair retry before falling back a rung. This makes quiz/flashcard/study-plan quality provider-independent.

**Step 4 — Caching stack** (biggest cost lever, in order of ROI):
1. **Provider-side prompt caching** — free win: keep the system prompt + subject context as a stable prefix. Groq cached tokens are 50% off *and don't count against rate limits* (stretches the free tier); Anthropic −90%; OpenAI −90%; Gemini context caching $0.05/M reads.
2. **Exact-match response cache** (Redis, key = normalized prompt + subject + task, TTL days): a curriculum is a *fixed corpus* — thousands of learners ask "explain Big-O" against the same lesson. 30–50% hit rates are realistic for quick-explanations on a fixed syllabus, and cached answers can be human-reviewed over time (quality ratchet).
3. **Semantic cache** (embed query with text-embedding-005 at $0.006/M, cosine ≥ ~0.93 against cached Q&A in pgvector — Postgres is already in the stack): catches paraphrases. Ship after exact-match proves out; guard against serving stale answers across different lesson contexts by scoping keys per subject/lesson.

### 3.3 Build vs. buy

| Option | What it gives | Tradeoffs | Verdict for Lattice |
|---|---|---|---|
| **Build thin (recommended)** | Registry + fallback + JSON normalization ≈ 300–500 lines on the existing httpx client | You own retry/telemetry code | Right choice now: full control of quota accounting (already custom), no per-request middleman, no new infra |
| **LiteLLM (self-hosted OSS)** | 100+ providers, fallbacks, budgets, virtual keys, OpenAI-compatible proxy | Another service to run/upgrade; Python proxy adds latency hop; overkill for ~6 providers | Adopt if provider count or internal consumers grow; its *SDK* (not proxy) can replace hand-rolled adapters cheaply |
| **OpenRouter (managed)** | 300+ models, one key, zero ops, its own failover, free-model pool | 5.5% credit fee; external dependency in the hot path; no per-user budget primitives (Lattice already built those) | Use as a **rung in fallback chains** and for cheap experimentation with new models — not as the primary path |
| **Portkey (managed or self-hosted; core went Apache-2.0 in March 2026)** | Mature semantic caching, guardrails (PII, jailbreak), observability | Config-heavy; managed tier is a real cost | Revisit at ~50k+ MAU when observability/guardrails outgrow homegrown; self-hostable now that it's open source |

### 3.4 Ops notes
- Extend the existing `ai_usage` table with `provider`, `model`, and **computed dollar cost** per request (prices live in the registry) — the daily token quota (H3) becomes a *dollar* quota, which is what actually needs protecting across providers with 100x price spreads.
- Keys per provider in env (`GROQ_API_KEY` pattern already established); health endpoint reports per-provider circuit state.
- Keep the "never leak upstream error text" hardening — it generalizes as-is.

---

## 4. Cost Model

**Assumptions** (tunable): 25% of MAU are weekly-active AI users; an active user/month does ~40 quick explanations, 20 deep-tutoring turns, 8 quizzes, 4 summaries/flashcard sets, 1 study plan; free users capped by existing daily quota; 5% of MAU on a paid tier get premium routing (Claude Sonnet 5) and 3x quota.

Per active user/month at matrix prices, before caching:
- Quick: 40 × $0.0003 = $0.012
- Deep tutoring: 20 × $0.0025 = $0.050
- Quizzes: 8 × $0.0044 = $0.035
- Summaries/flashcards: 4 × $0.0016 = $0.006
- Study plan: 1 × $0.0058 = $0.006
- **≈ $0.11 per active user ≈ $0.027 per MAU** (at 25% active)
- Premium (paid) user on Claude-heavy routing: ~$0.55/user/month — trivially covered by any paid price point.

| Scale | Naive (all-Groq-70B, no cache) | Routed matrix | Routed + 35% cache hit + free tiers | Notes |
|---|---|---|---|---|
| **1k MAU** | ~$40/mo | ~$27/mo | **~$0–15/mo** | Fits almost entirely inside Groq dev tier + Gemini free 1,500 req/day + Cerebras 1M tok/day |
| **10k MAU** | ~$400/mo | ~$270/mo | **~$150–200/mo** | Free tiers now a minority subsidy; caching does the work |
| **100k MAU** | ~$4,000+/mo | ~$2,700/mo | **~$1,500–1,900/mo** | Negotiate committed-use with Groq/Google; DeepSeek off-peak batch for pre-generation |

Even the pessimistic column is ~$0.04/MAU — **AI COGS are not the threat to unit economics; retention is.** The levers, ranked:
1. **Response + semantic caching** (30–50% of quick-explanation volume on a fixed curriculum) — the single biggest lever, and it *improves* latency.
2. **Small-model-first cascade**: answer with GPT-OSS-120B; escalate to Flash/Sonnet only on user "explain differently" taps or low-confidence signals. Keeps ~80% of volume at ≤$0.60/M output.
3. **Prompt caching everywhere** (50–90% off the repeated system+lesson prefix, which dominates input tokens in tutoring).
4. **Quota tiers**: free = current daily caps on cheap routes; paid = higher caps + premium models. Because the quota system already exists, tier gating is a config change, and premium routing costs ~$0.55/user against a likely $8–15/mo price.
5. **Batch pre-generation** of quiz banks/summaries per lesson at −50% (any batch API) or −50–75% (DeepSeek off-peak) — then most "generation" requests become cache reads.

---

## 5. Feature Unlocks from Multi-Provider

1. **Voice tutor (highest ROI)** — Groq Whisper-turbo STT at ~$0.0006/min means a 10-minute voice session costs ~$0.006 in transcription; pair with Deepgram Aura (~$0.036/min) or standard neural TTS ($12–22/M chars) for spoken replies. A full voice-tutoring session lands under $0.15 — viable even on mid-priced paid tiers. Groq being the existing provider makes STT a weekend project.
2. **Whiteboard/handwriting photo help** — Gemini 3 Flash is natively multimodal at $0.50/M input; a photo of a proof or circuit diagram + "where did I go wrong?" is a single cheap call. This is a signature differentiator for math-heavy CS/robotics content and requires the Gemini adapter anyway.
3. **Long-context document Q&A** — students upload a textbook chapter/paper/lecture PDF; Gemini's 1M-token context (or Claude Sonnet's 1M-ctx-no-surcharge) enables whole-document tutoring without building a RAG pipeline first; the semantic-search embeddings (§2) later upgrade this to cited retrieval.
4. **Semantic curriculum search** — at $0.006/M embeddings the entire 29-subject corpus embeds for pennies; powers "which lesson covers amortized analysis?", prerequisite-aware recommendations, and the semantic cache from §3.
5. **Real code review at scale** — Claude Haiku/Sonnet unlock credible project feedback (the weakest area for open models), a feature strong enough to headline a paid tier.
6. **On-device/offline options** — Lattice is a PWA with offline support; WebGPU in-browser small models (via transformers.js-class runtimes) or a documented local-Ollama mode can serve flashcard review and canned hints offline. Treat as exploration: real cost is UX, not tokens.
7. **Cheap eval/AB harness** — OpenRouter's free-model pool + HF Inference Providers give a zero-cost way to benchmark new models against logged (anonymized) tutor transcripts before promoting anything into the routing table.

---

## Recommended sequencing
1. **Now**: extract provider registry + fallback executor from `call_groq_chat`; add Gemini (free tier) as rung 2; move quiz generation to Gemini structured output; add dollar-cost columns to `ai_usage`.
2. **Next**: exact-match response cache; prompt-caching-friendly prompt layout; Anthropic adapter for paid-tier tutoring + code review; embeddings + pgvector search.
3. **Then**: semantic cache; voice tutor (Groq Whisper); vision help (Gemini); batch pre-generation of quiz banks; revisit Portkey/LiteLLM proxy at ~50k MAU.

## Sources
- Groq: [groq.com/pricing](https://groq.com/pricing), [console.groq.com/docs/rate-limits](https://console.groq.com/docs/rate-limits), [cloudzero.com/blog/groq-pricing](https://www.cloudzero.com/blog/groq-pricing/), [eesel.ai/blog/groq-pricing](https://www.eesel.ai/blog/groq-pricing), [tokenmix.ai/blog/groq-free-tier-limits-2026](https://tokenmix.ai/blog/groq-free-tier-limits-2026)
- Gemini: [ai.google.dev/gemini-api/docs/pricing](https://ai.google.dev/gemini-api/docs/pricing), [ai.google.dev/gemini-api/docs/rate-limits](https://ai.google.dev/gemini-api/docs/rate-limits), [pricepertoken.com/pricing-page/model/google-gemini-3-flash-preview](https://pricepertoken.com/pricing-page/model/google-gemini-3-flash-preview), [devtk.ai gemini-3-5-flash](https://devtk.ai/en/models/gemini-3-5-flash/), [yingtu.ai gemini free tier](https://yingtu.ai/en/blog/gemini-api-free-tier)
- OpenAI: [developers.openai.com/api/docs/pricing](https://developers.openai.com/api/docs/pricing), [benchlm.ai/openai/api-pricing](https://benchlm.ai/openai/api-pricing), [aipricing.guru/openai-pricing](https://www.aipricing.guru/openai-pricing/)
- Anthropic: [platform.claude.com/docs/en/about-claude/pricing](https://platform.claude.com/docs/en/about-claude/pricing), [tldl.io/resources/anthropic-api-pricing](https://www.tldl.io/resources/anthropic-api-pricing), [cloudzero.com/blog/claude-api-pricing](https://www.cloudzero.com/blog/claude-api-pricing/)
- DeepSeek: [api-docs.deepseek.com/quick_start/pricing](https://api-docs.deepseek.com/quick_start/pricing/), [cloudzero.com/blog/deepseek-pricing](https://www.cloudzero.com/blog/deepseek-pricing/)
- Mistral: [mistral.ai/pricing](https://mistral.ai/pricing/), [cloudzero.com/blog/mistral-api-pricing](https://www.cloudzero.com/blog/mistral-api-pricing/)
- OpenRouter: [openrouter.ai/pricing](https://openrouter.ai/pricing), [openrouter.ai/docs/api_reference/limits](https://openrouter.ai/docs/api_reference/limits), [costgoat.com/pricing/openrouter-free-models](https://costgoat.com/pricing/openrouter-free-models)
- Together/Fireworks: [together.ai/pricing](https://www.together.ai/pricing), [docs.fireworks.ai/serverless/pricing](https://docs.fireworks.ai/serverless/pricing), [morphllm.com/comparisons/fireworks-vs-together](https://www.morphllm.com/comparisons/fireworks-vs-together)
- Cerebras: [cerebras.ai/pricing](https://www.cerebras.ai/pricing), [pricepertoken.com/endpoints/cerebras/free](https://pricepertoken.com/endpoints/cerebras/free)
- Hugging Face: [huggingface.co/docs/inference-providers/pricing](https://huggingface.co/docs/inference-providers/pricing), [huggingface.co/pricing](https://huggingface.co/pricing)
- Embeddings: [pricepertoken.com/embedding](https://pricepertoken.com/embedding), [embeddingcost.com](https://embeddingcost.com/), [tokenmix.ai text-embedding comparison](https://tokenmix.ai/blog/text-embedding-models-comparison)
- STT/TTS: [futureagi.com STT benchmarks 2026](https://futureagi.com/blog/speech-to-text-apis-in-2026-benchmarks-pricing-developer-s-decision-guide/), [awesomeagents.ai transcription pricing](https://awesomeagents.ai/pricing/transcription-api-pricing/), [gradium.ai best TTS APIs 2026](https://gradium.ai/content/best-text-to-speech-apis-2026)
- Gateways: [requesty.ai litellm-vs-portkey-vs-openrouter](https://www.requesty.ai/blog/litellm-vs-portkey-vs-openrouter-best-llm-gateway-2026), [klymentiev.com/blog/llm-gateway-guide](https://klymentiev.com/blog/llm-gateway-guide), [wavect.io gateway comparison](https://wavect.io/blog/llm-gateway-router-comparison-2026/)
