# BiteWise

A multi-user **personal health, nutrition and safety PWA** with a crisp
spring-mint and white interface. Track meals, workouts and supplements; check
food against your medications and allergies; scan grocery barcodes for a
personalised risk score.

Built with Next.js (App Router), TypeScript (strict), Tailwind CSS, Prisma +
Postgres/pgvector, Upstash Redis and an ordered AI fallback chain across Groq,
NVIDIA NIM and OpenRouter. Designed for Vercel serverless, so every route is
stateless and every query is scoped to the signed-in user.

Sign in with **Google or email + password**, pick a **user mode** (normal,
medication-taking or supplement-taking), and manage everything from a dedicated
`/profile` screen. Sessions are database-backed and roll for 60 days.

> AI-assisted informational guidance, **not medical advice**. Always consult
> your doctor or pharmacist. When the AI is unsure it returns `CAUTION`, never
> `SAFE`.

---

## Status

Build order follows `AGENTS.md` §11.

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Scaffold: Next + TS strict + Tailwind, env validation, Prisma schema + pgvector migration, folder structure | ✅ done |
| 2 | Auth.js v5, rolling 60-day sessions, middleware, login page, app shell | ✅ done |
| 3 | PWA: manifest, Serwist service worker, offline page, install prompt | ✅ done |
| 4 | Safety profile + nutrition / workouts / trackers APIs, pages, charts, dashboard | ✅ done |
| 5 | AI core: OpenRouter wrapper, "AI is Sleeping" UI, Redis, rate limits, profile hash | ✅ done |
| 6 | Food–drug interaction checker (text, then photo, then L2/L3 caching) | ✅ done |
| 7 | Barcode scanner: Open Food Facts + cache, AI score, log-to-nutrition | ✅ done |
| 8 | Polish: a11y, skeletons, error boundaries, docs, deploy | ✅ done |
| 9 | AI hardening: rule checks first, multi-provider fallback chain, circuit breaker, benchmark | ✅ done |

**Phase 1 note:** the initial migration is applied to the project's Neon
database. `vector` 0.8.7, the `vector(1536)` column and
`AiCacheEntry_embedding_hnsw_idx` (HNSW, `vector_cosine_ops`) are verified
present. Re-run with `npm run db:deploy` for new migrations or environments.

**Phase 3 note:** verified in a production build (`npm run build` +
`npm start`) using Chrome DevTools Protocol: `manifest.webmanifest` and the
192/512/maskable icons are served, the service worker registers at `/sw.js`
and controls the page, `/~offline` is precached, `/api/*` is `NetworkOnly`
(never cached), and with the server stopped a navigation to `/nutrition` is
answered by the service worker with the precached `/~offline` page
("You're offline"). Install-prompt behaviour on Android/iOS still needs a real
device (or Chrome's installability audit) to confirm.

**Phase 4 note:** `/api/profile`, `/api/nutrition`, `/api/workouts` and
`/api/trackers` are implemented with zod-validated inputs and every query
scoped by `session.user.id`. Verified end-to-end against the Neon database
with two seeded users: profile create/update + hash change, meal logging,
templates, supplements + streaks, workout PRs/volume, hydration/sleep/weight,
dashboard and page rendering. Cross-user checks confirm one user cannot read,
delete or reuse another user's meal, template or workout, and unauthenticated
calls return `401`. A second migration adds editable nutrition/hydration goals
to `HealthProfile`.

**Phase 5 note (superseded by Phase 9 for completions):**
`src/lib/ai/openrouter.ts` never throws — every failure maps
to `{ status: "sleeping", reason }`, with one JSON-repair retry, a timeout and
code-fence stripping. `src/lib/redis.ts` is fail-soft through `redisCall`: an
unreachable Upstash instance returns cache misses, and rate limiting plus the
circuit breaker fall back to per-process memory, so the L2 outage must not break
the feature or allow unlimited AI. `AiSleepingState` renders all four reasons
with reduced-motion support. Verified with a bad key: the request returned
`sleeping/error` quickly and the preview page rendered every sleeping variant.
Redis is now tested live and in all three failure modes (see Phase 9 / Decision
49).

**Phase 6 note:** `/api/interactions` implements the §4 flow — auth → rate
limit → L2 exact cache → L3 pgvector similarity → LLM → write-back. Text and
photo modes are both live: photos are compressed in the browser (max side
1024px, JPEG 0.75; server rejects data URLs over ~1.5 MB) and a vision call
extracts the dish name and ingredients before analysis. Results render a
colour-coded risk badge (SAFE/CAUTION/AVOID), an interaction list with severity
and timing tips, a `Cached` pill, the disclaimer, and the "AI is Sleeping" card
on every failure (with retry cooldown). Empty profiles still run the check and
show a nudge. Verified against Neon with a seeded user: `401` unauthenticated,
`400` for invalid/oversized input, `sleeping/error` for both text and photo with
the placeholder key, no crash, no history row written on failure, and an
L3 round-trip probe confirming a >0.94 cosine hit, an orthogonal miss and JSON
persistence. The result card and sleeping card were also driven in headless
Chrome with a mocked API response. The real caching order was then exercised
end-to-end against local fake OpenRouter/Upstash servers (via `OPENROUTER_BASE_URL`
and the Upstash env vars): the first check returned `cached: false` after one
completion + one embedding; a repeat returned `cached: true` with **no** new
model or embedding call (L2 hit); a semantically similar query returned
`cached: true` from L3 after one embedding and no completion; and a second user
with a different profile returned `cached: false` and called the model again.
`InteractionHistory` had exactly one row per fresh answer and `AiCacheEntry` one
row per profile. Upstash is still a placeholder in `.env`; the deterministic
cache runs therefore used local fake OpenRouter/Upstash servers. Re-smoke the
same paths once real Upstash credentials are set.

**Phase 7 note:** `/api/barcode/[code]` validates the code (digits, 8–14),
applies the same per-user rate limit, then reads the product from L2
(`off:barcode:{code}`, 30 days; `off:missing:{code}`, 15 minutes) before falling back
to Open Food Facts v2 with the required `User-Agent`. It returns name, brand,
image, ingredients, allergens, additives, Nutri-Score/NOVA and a curated
nutrient set. The personalised analysis (`ai:barcode:{code}:{profileHash}`, 7
days) is validated by `barcodeAnalysisSchema` and rendered with alerts pinned at
the top, a colour-coded gauge (emerald ≥70 / amber 40–69 / rose <40), green
pros, amber/red cons, the product nutrition table and a one-tap "Log to today's
nutrition" button (`log_scan` → `FoodLog.source = SCANNER`). The scan UI offers
camera scanning via dynamically imported `html5-qrcode` (with a friendly
permission-denied state) and manual entry. On an AI failure the page renders
`AiSleepingState` with the raw OFF ingredients and nutrition table beneath it;
an unknown product shows a friendly empty state. Verified against Neon and live
Open Food Facts (`3017620422003` → Nutella): 401/400 validation, a real `ok`
analysis, `not_found` for `0000000000000`, L2 hit with `cached:true` and no
second model call, a different profile missing the cache, `log_scan` producing
a `SCANNER` food log, and the interaction L2 path still working after the L3
helper was generalised. Headless Chrome verified the success card (alerts before
pros, gauge score, nutrition, log confirmation) and the sleeping card with raw
product data. ScanHistory gets one row per fresh analysis.

**Phase 8 note:** every app route has a streaming skeleton
(`src/components/ui/PageSkeleton.tsx`) with `aria-busy` and a visually hidden
status message, and three error boundaries cover failures: `src/app/error.tsx`
(root pages), `src/app/(app)/error.tsx` (the authenticated shell survives) and
`src/app/global-error.tsx` (last resort for a broken root layout). A friendly
404 page handles unknown URLs. Accessibility hardening added one consistent
`:focus-visible` ring, fixed low-contrast `zinc-400` text/icons to `zinc-500`,
labelled every chart with recharts' `accessibilityLayer`, kept the skip link and
labelled `nav` landmarks, and verified every input, button, link, image, `h1`,
`lang`, `main` and id set in headless Chrome on all seven pages (login + six app
pages) with zero findings. Security headers (`nosniff`, `Referrer-Policy`,
`X-Frame-Options: DENY`, `Permissions-Policy: camera=(self)`) and
`poweredByHeader: false` are set in `next.config.ts`. Mutation errors now go
through a shared `friendlyError` helper, so an offline tap says
"nothing you entered was lost" instead of surfacing `Failed to fetch`. Verified
end-to-end: the 404 page renders, both route-level boundaries render after a
deliberately thrown Server Component (the app shell and its navigation stay
usable), the loading skeleton streams before a slow page resolves, and security
headers are present on responses. `tsc`, `lint` and `build` are clean. Remaining
verification is hardware/account-bound: the install prompt on a real Android/iOS
device and real Google/Upstash credentials.

**Phase 9 note:** the AI layer is no longer OpenRouter-only. One
OpenAI-compatible client (`src/lib/ai/client.ts`) is called by an ordered
fallback chain (`src/lib/ai/chain.ts`) built from `AI_TEXT_CHAIN` and
`AI_VISION_CHAIN`; Groq, NVIDIA NIM and OpenRouter keys are all optional and a
provider with an empty key is skipped. Failures move to the next entry on
timeout, 429, 5xx, empty output or invalid JSON (after one repair), with an
overall `AI_TOTAL_BUDGET_MS` and per-call `AI_CALL_TIMEOUT_MS`. A 429 honours
`Retry-After` and opens a short Redis circuit breaker for that provider/model.
Rule-based allergy and known-interaction checks
(`src/lib/safety/rules.ts`) run before any provider; an allergy/HIGH match
short-circuits to a deterministic AVOID, and rule findings are merged into every
AI result without lowering the risk. Cache keys still contain only the barcode
or normalized food plus `profileHash`; provider/model are stored in a
`{ data, meta }` envelope and never in the key. `npm run benchmark:models`
measures every chain entry (5 runs, real prompts, p50/p95, valid-JSON rate,
failures) and suggests an ordering. Verified live on 2026-12-07 with real Groq,
NVIDIA and OpenRouter keys plus the real Upstash database: model catalogs
listed, all chain entries verified, 5-run benchmarks for text and vision,
429 failover, invalid-JSON repair, `Retry-After` circuit opening,
provider-independent cache read/write, and the rule short-circuit.

## Definition of Done

- [x] Five tabs + dashboard work for independent users, every query scoped by
      `session.user.id`.
- [x] Rolling 60-day HTTP-only session; middleware gate + database validation.
- [x] Every AI failure mode (rate limit, quota, timeout, bad JSON, network)
      ends in the "AI is Sleeping" card with a retry — never a crash.
- [x] Repeated queries are served from cache with a visible `cached` flag
      (L2 exact; L3 semantic for text/photo checks), independent of the
      provider that answered.
- [x] AI providers fail over in order (Groq → NVIDIA → OpenRouter or whatever
      `AI_TEXT_CHAIN` / `AI_VISION_CHAIN` defines) with a shared circuit breaker
      and an overall budget.
- [x] Redis is optional: live, bad-token, bad-URL and missing-env modes all
      pass `npm run test:redis` without throwing, with cache/rate-limit/breaker
      fallbacks as documented. Auth sessions are database-backed.
- [x] Rule-based allergy and known-interaction checks run before any provider
      and cannot be overruled by the AI.
- [x] The medical disclaimer appears on every AI result and on every AI form.
- [x] Barcode scanning shows raw Open Food Facts data even when the AI sleeps.
- [x] PWA manifest, icons, service worker, offline fallback and install prompt.
- [x] Loading skeletons, error boundaries, 404, a11y audit, security headers.
- [x] README covers setup, env vars, scripts, decisions and Vercel deployment.
- [ ] Real Google sign-in (blocked on OAuth credentials) and install-prompt
      verification on a physical device.

---

## Setup

Requirements: **Node.js 20.9+** (CI/dev use Node 24), npm 10+.

```bash
npm install                 # also runs `prisma generate`
cp .env.example .env        # fill in the values (see below)
npm run db:deploy           # applies prisma/migrations (needs a real DATABASE_URL)
npm run dev                 # http://localhost:3000
```

The app fails fast at server start with a readable message if a required env
var is missing or malformed.

### Environment variables

Validated with zod in `src/lib/env.ts`.

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | yes | Neon **pooled** connection (host contains `-pooler`) |
| `DIRECT_URL` | yes | Neon **direct** connection, used by `prisma migrate` |
| `AUTH_SECRET` | yes | 32+ chars, `openssl rand -base64 32` |
| `AUTH_URL` | yes | Public base URL, e.g. `http://localhost:3000` |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | yes | Google OAuth client |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | no | L2 cache, shared rate limiting and the AI circuit breaker. Missing ⇒ no-Redis mode |
| `AI_RATE_LIMIT_MAX` | no | AI requests per user per hour; default `15` (Redis or in-process fallback) |
| `GROQ_API_KEY` | no | Enables the Groq provider; empty ⇒ skipped |
| `GROQ_BASE_URL` | no | Empty ⇒ `https://api.groq.com/openai/v1` |
| `NVIDIA_API_KEY` | no | Enables NVIDIA NIM; empty ⇒ skipped |
| `NVIDIA_BASE_URL` | no | Empty ⇒ `https://integrate.api.nvidia.com/v1` |
| `OPENROUTER_API_KEY` | no | Enables OpenRouter; empty ⇒ skipped |
| `OPENROUTER_MODEL` | no | Defaults to `openrouter/free`; used when no chain is set |
| `OPENROUTER_BASE_URL` | no | Empty ⇒ `https://openrouter.ai/api/v1`; set for a gateway or local mock |
| `AI_TEXT_CHAIN` | no | Ordered `provider:model` CSV, e.g. `groq:…,openrouter:…,nvidia:…` |
| `AI_VISION_CHAIN` | no | Same format, vision-capable models only |
| `AI_TOTAL_BUDGET_MS` | no | Overall budget per AI request; default `50000` |
| `AI_CALL_TIMEOUT_MS` | no | Per-provider-call timeout; default `20000` |
| `OPENROUTER_EMBEDDING_MODEL` | no | Empty ⇒ L3 semantic cache disabled |
| `OFF_USER_AGENT` | yes | Descriptive UA for Open Food Facts, e.g. `BiteWise/1.0 (you@example.com)` |

`.env` / `.env.local` are gitignored; `.env.example` is the committed
template. Never put real secrets in the repo.

At least one provider key is needed for live AI. If every key is empty, the
app still builds and every AI surface renders the "AI is Sleeping" state; rule
checks and all non-AI tracking continue to work.

### Google sign-in

Create a **Web application** OAuth client in Google Cloud Console and add these
authorized redirect URIs:

```text
http://localhost:3000/api/auth/callback/google
https://<your-vercel-domain>/api/auth/callback/google
```

Paste the client ID/secret into `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`. Until
then the login page renders, but shows a banner that Google OAuth is not
configured and the button cannot complete sign-in.

### Email + password accounts and profiles

Email/password sign-up and sign-in are built in (`/signup`, `/login`) with no
extra environment variables:

- Passwords are hashed with Node's built-in `scrypt`
  (`scrypt$N$r$p$salt$hash`) and compared with `timingSafeEqual`.
- `/api/auth/signup` and `/api/auth/login` create a normal Auth.js-compatible
  database `Session` row (`60` days, rolled in the app shell) and set the
  HTTP-only `authjs.session-token` / `__secure-authjs.session-token` cookie.
  `/api/auth/logout` deletes the session row and clears both cookies.
- `/profile` edits your display name, height, weight, user mode
  (`Normal user`, `Medication-taking user`, `Supplement-taking user`) and the
  safety profile (medications, allergies, sensitivities). Saving recomputes
  `profileHash`; changing weight also appends a `WeightLog` entry.
- After the first sign-in a one-time mode picker is shown. The choice is saved
  on `HealthProfile.userMode` and surfaced in the shell and AI-check hints.
- **Run the new migration** `20261225000000_add_password_and_profile_mode`
  with `npm run db:deploy` (or `npm run db:migrate` in development) before
  using the new profile fields.

The landing page is rendered at `/` for visitors and the dashboard is rendered
there for signed-in users; `/login` and `/signup` redirect signed-in users to
`/`. Email/password needs no Google credentials, so the app remains fully
usable with placeholder Google keys.

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | `next dev --webpack` (SW stays disabled in dev) |
| `npm run build` | `next build --webpack` (webpack is required for Serwist in Phase 3) |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint (flat config) over the repo |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run list:models` | Print live model IDs per provider (OpenRouter shows free/image tags) |
| `npm run verify:chains` | Check every chain entry against the live catalogs; flags unknown/deprecated IDs |
| `npm run benchmark:models` | Benchmark every `AI_TEXT_CHAIN` / `AI_VISION_CHAIN` entry (5 runs, p50/p95, valid-JSON rate, failures) |
| `npm run test:redis` | Run cache, rate-limit and breaker helpers in live / bad-token / bad-URL / missing-env modes |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run db:migrate` | Create/apply a migration in development |
| `npm run db:deploy` | Apply committed migrations (CI/Vercel) |
| `npm run db:validate` | Validate `prisma/schema.prisma` |
| `npm run db:studio` | Prisma Studio |

### Switching models/providers

1. Put a key in `.env.local` for one or more of `GROQ_API_KEY`,
   `NVIDIA_API_KEY`, `OPENROUTER_API_KEY`. An empty key skips that provider.
2. Order the chain from most to least preferred:

   ```bash
   AI_TEXT_CHAIN="groq:MODEL_ID,openrouter:MODEL_ID,nvidia:MODEL_ID"
   AI_VISION_CHAIN="openrouter:VISION_MODEL_ID"
   ```

   Entries are tried left to right. A provider/model is skipped when its key is
   missing. If `AI_TEXT_CHAIN` is empty, the app falls back to
   `OPENROUTER_MODEL` for backward compatibility; if it is set but every entry
   is missing a key, AI returns the sleeping state rather than silently using a
   provider you did not ask for.
3. Check the live catalog before trusting an ID, then benchmark the order:

   ```bash
   npm run list:models
   npm run verify:chains
   npm run benchmark:models
   ```

   `list:models` prints each provider's current IDs (OpenRouter is tagged
   `free`/`image`). `verify:chains` flags unknown or deprecated entries.
   `benchmark:models` runs every entry 5 times with the real interaction and
   vision prompts, validates the JSON with the same zod schemas, and prints
   p50/p95 latency, valid-JSON rate, failures and a suggested reliability-first
   ordering. `BENCHMARK_RUNS` (1–10) and `BENCHMARK_IMAGE=/path/to/photo.jpg`
   are optional.
4. Restart the dev server or redeploy. No code changes are needed; cached
   answers remain valid because the cache key is provider-independent.

The committed `.env.example` contains the winning order from the 2026-12-07
benchmark:

```bash
AI_TEXT_CHAIN="groq:openai/gpt-oss-20b,groq:openai/gpt-oss-120b,groq:qwen/qwen3.8-27b,openrouter:openrouter/free"
AI_VISION_CHAIN="nvidia:nvidia/nemotron-3.5-super-vl-120b-a12b,openrouter:openrouter/free,groq:qwen/qwen3.8-27b"
```

Failure behaviour: timeout, 429, 5xx, empty output or invalid JSON (after one
repair attempt) moves to the next entry. A 429 honours `Retry-After` and opens
a 5-second–10-minute circuit breaker (`ai:circuit:{provider}:{model}`), shared
through Redis when it is available and per-process otherwise, so other requests
skip that entry. `AI_TOTAL_BUDGET_MS` (default 50 s) bounds the whole request;
`AI_CALL_TIMEOUT_MS` (default 20 s) bounds one provider call. The vision chain
should contain only models that accept image input.

Reasoning models (`gpt-oss`, Qwen3, Nemotron, DeepSeek-R1, o-series) get an
8,192-token completion budget and `max_completion_tokens`; other models get
2,048 and `max_tokens`. Inline `<think>…</think>` blocks are stripped, the
`reasoning` / `reasoning_content` fields are ignored, and only the final JSON
answer is parsed. A provider that rejects either token field or
`response_format` is retried once with the alternative.

### If Redis is down

Redis is treated as an optimization, never a dependency:

- Every call goes through `redisCall` in `src/lib/redis.ts`: an 800 ms abort
  signal, no SDK retries, try/catch, and a typed
  `{ ok: true, value } | { ok: false, reason }` result. Nothing throws into a
  route.
- Missing `UPSTASH_REDIS_REST_URL` / `_TOKEN` switches the whole app to
  no-Redis mode with a single startup warning. No cache, no shared limiter and
  no remote breaker are attempted.
- Three consecutive failures open a per-process breaker for 60 seconds; requests
  skip Redis entirely during that window, then retry. This keeps a dead Upstash
  from adding 800 ms to every request.
- Cache reads become misses and the request continues to pgvector (when
  configured) and then the AI chain. Cache writes are skipped silently.
- Rate limiting falls back to an in-process sliding window with the same
  `AI_RATE_LIMIT_MAX` (default 15/hour/user), so an outage does not mean
  unlimited AI calls. A Redis failure itself never blocks a user.
- The circuit breaker falls back to a per-process map, so a failing provider is
  still skipped after the first trip.
- The Open Food Facts product cache is skipped and the product is fetched
  directly from Open Food Facts.
- Auth sessions are **database-backed** (`strategy: "database"` with the Prisma
  adapter), so login does not depend on Redis at all.

Command usage is kept low: the barcode route reads the product and its negative
marker in one `MGET`, the SDK's five retries are disabled, negative product
results expire after 15 minutes, rule-based-only interaction answers are not
cached at all, and a text check resolved entirely by the rule engine performs
no Redis call. Verify all four failure modes with:

```bash
npm run test:redis
```

### Privacy and free-tier providers

Food–drug checks send the food name, photo/ingredients, **medications,
allergies and sensitivities** to the selected AI provider. Barcode analysis
sends the product data plus the same profile fields. Free tiers may log,
retain or train on requests; check each provider's data policy before using it
for real health data. For sensitive profiles, prefer a paid/zero-retention
endpoint, a self-hosted OpenAI-compatible gateway, or keep only the rule-based
checks (which run locally before any provider call).

What stays local: API keys are server-side only; the app never logs prompts,
provider responses or medication/allergy values; Redis cache keys contain only
the barcode or normalized food plus a SHA-256 `profileHash`; the L3 embedding
call sends food text, not the profile. The provider still sees the prompt
content while answering, so the choice of provider is a privacy decision.

---

## Architecture

- **Caching hierarchy** — L1 Service Worker (shell + offline), L2 Upstash Redis
  (optional; exact keys, 7–30 day TTLs, keyed by `profileHash`, never raw
  medication names), L3 Postgres + pgvector (cosine similarity > 0.94 among
  entries with the same `profileHash`). A failure at any layer degrades to the
  next; L3 and L2 never block a request. See “If Redis is down”.
- **AI layer** — one OpenAI-compatible client (`src/lib/ai/client.ts`) serves
  Groq, NVIDIA NIM and OpenRouter. `src/lib/ai/chain.ts` walks
  `AI_TEXT_CHAIN` / `AI_VISION_CHAIN` in order, skips open circuits, enforces
  the overall budget and per-call timeout, retries invalid JSON once on the same
  entry, then moves on. Failures become a `sleeping` result
  (`rate_limit` / `quota` / `timeout` / `error`) that renders `AiSleepingState`.
  A 429 honours `Retry-After` and opens a short Redis circuit breaker.
- **Safety rules** — `src/lib/safety/rules.ts` runs allergy, sensitivity and a
  curated known-interaction table before any provider. An allergy or HIGH
  medication match short-circuits to AVOID; otherwise rule findings are merged
  into the AI result and can only raise the risk, never lower it. Barcode rule
  alerts are pinned first and cap the AI score.
- **Auth** — Auth.js v5 with the Prisma adapter and database sessions; rolling
  `maxAge` 60 days, `updateAge` 24h, HTTP-only + `sameSite=lax` cookies
  (`secure` on https). `src/proxy.ts` gates routes on the session cookie at the
  edge; `src/app/(app)/layout.tsx` validates the session against the database
  and rolls its expiry on every app request. Every API route must also call
  `auth()` and scope queries by `session.user.id`.
- **Data** — every log table is indexed on `(userId, createdAt)` and every
  query is scoped by `session.user.id`.

### Folder layout

```text
src/
├── app/               # routes; (app) shell, (auth)/login, ~offline, api/*
│   ├── error.tsx      # root error boundary
│   ├── global-error.tsx
│   ├── not-found.tsx  # friendly 404
│   └── (app)/loading.tsx + per-route loading.tsx skeletons
├── components/
│   ├── ui             # cards, rings, progress bars, nav + shell + skeleton
│   ├── nutrition      # macro rings, meal/template/supplement forms
│   ├── workouts       # logger, PR cards, 30-day chart
│   ├── trackers       # water, sleep, weight + charts
│   ├── profile        # tag inputs + safety-profile editor
│   ├── interactions   # food checker form, result card, photo upload
│   ├── scanner        # barcode camera/manual entry, result card, log button
│   ├── pwa            # install prompt (Phase 3)
│   └── ai             # AiSleepingState (Phase 5)
└── lib/
    ├── api.ts         # requireUserId + JSON error helpers
    ├── client.ts      # browser fetch helpers
    ├── dates.ts       # UTC day boundaries + chart buckets
    ├── queries.ts     # user-scoped read models shared by pages + routes
    ├── schemas.ts     # zod schemas + shared constants
    ├── redis.ts       # L2 cache keys/TTLs + fail-soft rate limiting
    ├── vector.ts      # L3 pgvector similarity + store (raw SQL)
    ├── openfoodfacts.ts # OFF v2 fetcher + product mapping
    ├── safety/
    │   └── rules.ts   # allergy / sensitivity / known-interaction rules
    └── ai/
        ├── types.ts   # pure shared AI types
        ├── providers.ts # provider registry + chain parsing
        ├── client.ts  # one OpenAI-compatible client
        ├── chain.ts   # ordered fallback + budget + JSON repair
        ├── circuit.ts # short Redis circuit breaker
        ├── cache.ts   # provider-independent { data, meta } envelope
        ├── openrouter.ts # OpenRouter embeddings only (L3)
        └── prompts.ts # prompt text for interaction/vision/barcode
scripts/
└── benchmark-models.ts # chain benchmark (tsx)
prisma/
├── schema.prisma
└── migrations/
    ├── 20261206000000_init/
    ├── 20261206010000_add_profile_goals/
    └── 20261225000000_add_password_and_profile_mode/
```

---

## Decisions

Recorded because `AGENTS.md` leaves them open or the installed versions differ
from the sketch.

1. **Next.js 16.5 + React 19.3 + Tailwind v4.** This is what
   `create-next-app` ships. Tailwind v4 uses the `@tailwindcss/postcss`
   plugin and `@theme` tokens in `globals.css`; there is no
   `tailwind.config.ts`.
2. **`next build --webpack`.** Next 16 defaults to Turbopack, but
   `@serwist/next` needs webpack. Choosing webpack now means one stable build
   script across phases. Dev runs plain `next dev`; the service worker is
   disabled in development.
3. **ESLint CLI, not `next lint`.** Next 16 removed `next lint`; the `lint`
   script is `eslint .` with the generated flat config.
4. **Prisma pinned to 6.19.x.** Prisma 7 requires `prisma.config.ts` and a
   driver adapter (`@prisma/adapter-pg`) and changes env loading. Prisma 6
   keeps the standard `prisma-client-js` generator, which works with Next's
   server runtime and Vercel. Revisit when v7 is the simpler path.
5. **HNSW index for pgvector.** `ivfflat` needs training data and is a poor
   fit for a freshly migrated table; HNSW works on an empty table and gives
   better recall. Index uses `vector_cosine_ops` to match the > 0.94 cosine
   threshold.
6. **Auth.js v5** (`next-auth@beta`) with the Prisma adapter and database
   sessions, chosen over Better Auth so the `User`/`Account`/`Session` models
   live in the same Prisma schema.
7. **Removed `cacheComponents` / `partialPrefetching` / the Turbopack CSS
   loader** that CNA 16.5 adds by default. Standard PostCSS + default caching
   semantics keep the build portable between webpack and Turbopack; the
   experimental flags are unnecessary here.
8. **`server-only` added** — a tiny guard package so server config (Prisma,
   Redis, OpenRouter keys) cannot be imported into a client component.
9. **npm 11 `allowScripts` pin** in `package.json` so Prisma's engine
   postinstall is permitted. Bump the pins when Prisma is upgraded.
10. **Neon Postgres** is the database. `DATABASE_URL` is the pooled
    (`-pooler`) string used by the app; `DIRECT_URL` is the direct string used
    by Prisma Migrate. The initial migration has been applied there:
    `vector` 0.8.7, `AiCacheEntry.embedding vector(1536)` and the HNSW
    `vector_cosine_ops` index are confirmed. No Neon-specific driver or
    setup is used — the standard Prisma Postgres setup stays in place.
11. **`src/proxy.ts`, not `src/middleware.ts`.** Next.js 16 renamed the
    Middleware convention to Proxy (`middleware.ts` is deprecated and warns at
    build). Behaviour and matcher are unchanged, so this differs from the
    `AGENTS.md` §10 tree only in the filename.
12. **Edge-safe proxy + database validation.** Prisma cannot run on the Edge
    runtime, so the proxy only checks for the presence of the session cookie
    and returns `401` for API paths / redirects for pages. The `(app)` layout
    does the real `auth()` lookup against the database (and triggers the
    rolling-session update). This keeps the proxy fast and stateless while
    still guaranteeing no page renders without a valid session.
13. **`/~offline` is precached explicitly** via `additionalPrecacheEntries`
    in `next.config.ts`. Serwist does not include Next's `~offline` prerender
    in the auto-generated manifest, and without it an offline navigation has
    no fallback to serve (it fails with `ERR_FAILED`). The revision is a fresh
    UUID per build so clients refresh the page when it changes.
14. **Service worker runtime caching:** `NetworkOnly` for every non-GET and for
    all same-origin `/api/*`, then Serwist's `defaultCache`. This prevents
    user-scoped API responses and mutations from ever being replayed from
    cache. Authenticated page/RSC caches are cleared by
    `ClearCacheOnLogin` whenever the login page mounts (precache is kept), so a
    shared device cannot show the previous user's pages.
15. **Service worker is disabled in development** (`disable: NODE_ENV ===
    "development"`). Turbopack dev + Serwist is unsupported and stale SWs make
    local debugging confusing; the SW is exercised through `npm run build` +
    `npm start`.
16. **Nutrition/hydration goals live on `HealthProfile`** (second migration).
    They are per-user settings, 1:1 with the user, and putting them next to the
    safety profile avoids a second settings table. Defaults: 2000 kcal /
    120 g protein / 250 g carbs / 70 g fat / 2500 ml water.
17. **API bodies use a discriminated action** (`{ action }` for nutrition,
    `{ type }` for trackers). One route per tab keeps the `AGENTS.md` §10
    surface, and zod's discriminated unions give per-action validation with
    precise error messages.
18. **Day boundaries are UTC.** `@db.Date` supplement rows and the
    "today" log windows both use UTC midnight (`src/lib/dates.ts`). Vercel runs
    in UTC and this keeps server, database and chart buckets consistent without
    a timezone library. Users near a UTC boundary may see the day roll a few
    hours early — acceptable for now.
19. **`recharts` is used for the two time-series charts** (30-day workout
    volume, weight trend). It is in the approved stack (`AGENTS.md` §2) and is
    only imported by client components. Everything else (rings, water bars) is
    plain SVG/CSS to keep client bundles small.
20. **One client, ordered fallback chain.** `src/lib/ai/client.ts` is the only
    OpenAI-compatible completion client. `src/lib/ai/chain.ts` tries
    `AI_TEXT_CHAIN` / `AI_VISION_CHAIN` entries in order and moves on for
    timeout, 429, 5xx, empty output or invalid JSON (after one repair attempt).
    An exhausted chain returns `{ status: "sleeping" }` instead of throwing, so
    the UI still has one failure surface. A 429 honours `Retry-After`; both the
    overall budget and per-call timeout are configurable.
21. **Redis is fail-soft, and every call goes through one wrapper.**
    `redisCall` adds an 800 ms abort signal, disables the SDK's five retries,
    catches everything and returns a typed result. Three consecutive failures
    open a 60-second per-process breaker so a dead Upstash stops costing 800 ms
    per request. Missing env vars switch to no-Redis mode with one startup
    warning. Cache reads become misses; writes are skipped; rate limiting and
    the circuit breaker fall back to per-process memory. L2 must never turn a
    request into an error page, and a Redis failure itself never blocks a user.
22. **Secrets stay out of the repo.** `.env` is local-only and git-ignored;
    `.env.example` ships empty provider keys and placeholders. Every AI
    provider key is optional: with none set the app still builds, rule checks
    and tracking work, and every AI surface returns the sleeping state. No
    prompt, key or provider response body is logged.
23. **L3 uses raw SQL, not Prisma typed queries.** `AiCacheEntry.embedding` is
    an `Unsupported("vector(1536)")` column, so `src/lib/vector.ts` uses
    `$queryRaw` / `$executeRaw` with a `'[…]'::vector` parameter. The lookup is
    `1 - (embedding <=> $1) >= 0.94` filtered by `kind = INTERACTION` and the
    same `profileHash`, ordered by cosine distance with `LIMIT 1`. Both helpers
    swallow errors and return a miss so L3 can never block a request.
24. **Request order is auth → rules → rate limit → L2 → L3 → LLM.** Text checks
    run the rule engine first; a deterministic AVOID returns without touching
    Redis or a provider. Photo checks apply the limit before vision (the only
    way to learn the food), then run rules. The limit also applies to cache
    hits, which is intentional abuse protection on an endpoint where a caller
    could otherwise enumerate foods cheaply; a hit never calls the model.
    `AI_RATE_LIMIT_MAX` is env-tunable and the same value is used by the
    in-process fallback.
25. **Cache query = dish name + ingredients.** Text checks key on the typed
    food; photo checks key on the vision-extracted dish name plus its
    ingredients, so two photos of the same dish with different sides do not
    collide. Medication/allergy names never appear in a key — only the
    `profileHash`.
26. **Photo uploads are compressed on the client.** A canvas scales the longest
    side to 1024px and encodes JPEG at 0.75, stepping quality down to 0.4 if
    needed; the server rejects anything above ~1.5 MB and non-image data URLs.
    This keeps the vision payload small and the free-tier quota usable. Camera
    capture is behind the file input's `capture` attribute (HTTPS/localhost).
27. **Interaction history stores food + risk only.** `InteractionHistory` rows
    are written after a fresh answer (not on cache hits or failures) and contain
    no medication or allergy data, so the dashboard and recent-checks list can
    show past checks without duplicating sensitive profile fields.
28. **All provider base URLs are optional.** `GROQ_BASE_URL`,
    `NVIDIA_BASE_URL` and `OPENROUTER_BASE_URL` default to their public APIs
    and exist for an OpenAI-compatible gateway and for local fake servers in
    tests. Trailing slashes are trimmed so `/chat/completions` resolves
    correctly. Leave them empty in production.
29. **Barcode answers deliberately skip L3.** Interactions use pgvector
    similarity because "oatmeal" and "porridge" are interchangeable. A barcode
    analysis, however, is bound to one product's ingredient list: a >0.94
    near-match could return an analysis for a *different* product, which is
    unsafe for allergy alerts. The barcode path therefore uses L2 only
    (`ai:barcode:{code}:{profileHash}`), while `AiCacheEntry` still carries the
    `BARCODE` kind for future use.
30. **Product data and negative results are cached separately.**
    `off:barcode:{code}` holds the mapped product for 30 days (shared across
    users, no personal data). `off:missing:{code}` remembers a not-found for
    15 minutes so repeated scans of an unknown item do not hammer Open Food
    Facts but a catalog update is seen quickly. Both keys are read in one
    `MGET`. A network/server failure is *not* cached — only a genuine not-found
    is. Rule-based-only answers are not cached at all.
31. **A failed AI call still returns the product.** The `sleeping` barcode
    response includes `product: BarcodeProduct | null` so the scanner can render
    raw Open Food Facts ingredients and nutrition beneath `AiSleepingState`.
    That is why `BarcodeResponse` has both `sleeping` and `error` variants:
    `error` is an OFF fetch failure (nothing to show), `sleeping` is an AI
    failure (product data survives).
32. **Scanning uses `html5-qrcode` + manual entry.** The library is dynamically
    imported inside the camera effect so it never enters the server bundle or
    the first paint; the camera only starts on an explicit button press, and a
    denied/unavailable camera shows a friendly message with manual entry always
    available. `html5-qrcode@2` is the barcode library named in §2 and is only
    loaded client-side on demand; `npm audit` reports no advisories for it.
33. **`log_scan` writes `FoodLog.source = SCANNER`.** The scanner logs per
    serving when OFF provides a serving size, otherwise per 100 g, and labels
    the row (`"<product> (<amount>)"`). `ScanHistory` gets one row per *fresh*
    analysis only, so the dashboard's recent-scans list never shows cache-hit
    duplicates.
34. **Loading skeletons are route-level, not spinners.** A shared
    `PageSkeleton` fills `(app)/loading.tsx` and each tab's `loading.tsx`.
    Skeletons keep the final layout stable (fewer jumps) and the `aria-busy` +
    `role="status"` text tells screen readers that content is still arriving.
    The pulse animation is switched off by the global reduced-motion rule.
35. **Three error boundaries, one failure voice.** `app/error.tsx` covers root
    pages, `app/(app)/error.tsx` keeps the shell/navigation mounted, and
    `app/global-error.tsx` renders its own `<html>`/`<body>` if the root layout
    itself fails. All three offer a retry and a way home, and log only the error
    digest — never the message, which could contain user data. A custom
    `not-found.tsx` replaces the default 404.
36. **A11y baseline.** One global `:focus-visible` ring, a skip link, labelled
    `nav` landmarks, one `h1` per page, every form control labelled, every
    icon-only button named, decorative icons `aria-hidden`, and recharts charts
    wrapped with `accessibilityLayer` so they are keyboard-explorable. Low
    contrast informational text/icons were raised from `zinc-400` to `zinc-500`
    to meet WCAG AA on white. Charts remain visual-first; their numbers are also
    available in the surrounding headings/lists.
37. **Security headers are framework-safe.** `next.config.ts` sets
    `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`,
    `Permissions-Policy` (camera only for self) and removes `X-Powered-By`. A
    strict CSP is deliberately deferred: Next's inline bootstrap needs a
    nonce-aware setup, and a half-configured CSP is worse than none.
38. **Known advisory: Prisma 6 CLI toolchain.** `npm audit` reports 4 high
    advisories in `deepmerge-ts` / `effect` via `@prisma/config` / `prisma`.
    The only fix is Prisma 7, which requires `prisma.config.ts` and a migration
    review (see decision 4). This is build/CLI surface, not app runtime; revisit
    when Prisma 7 is adopted. Do not run `npm audit fix --force` blindly — it
    will do the major upgrade.
39. **Provider registry and chain parsing are pure.** `src/lib/ai/providers.ts`
    takes env-like strings and returns a registry plus ordered entries, with no
    `env` or `server-only` import. The benchmark script and any future
    diagnostics reuse the exact same rules as the app. An empty API key removes
    the provider from the registry; an explicit chain is filtered to configured
    providers; an empty chain falls back to `OPENROUTER_MODEL` for backward
    compatibility.
40. **JSON mode is capability-gated, with a 400 fallback.** The client sends
    `response_format: { type: "json_object" }` for chat models and relies on the
    prompt's "return only JSON" instruction for non-chat/unknown endpoints. If a
    provider still rejects `response_format` with a 400, the call is retried
    once without it. Code fences are stripped before parsing either way.
41. **Circuit breaker state is Redis with a per-process mirror.** Vercel
    functions are stateless, so the shared breaker lives in
    `ai:circuit:{provider}:{model}` (an expiry timestamp); 429 uses the
    `Retry-After` value when present, other failures use short fixed TTLs. A
    per-process map is written on every trip and checked first, so the breaker
    still works in no-Redis mode or while Upstash is unhealthy. Redis being down
    never blocks AI; the memory breaker simply becomes the only layer.
42. **Rules run before providers and can only raise risk.** Allergy and
    sensitivity matches plus a curated known-interaction table run first. An
    allergy or HIGH medication match short-circuits to a deterministic AVOID
    with no provider call. Otherwise rule findings are merged into the AI result,
    duplicate interactions are removed, and `riskLevel` takes the higher value.
    If the AI is unavailable but rules found something, the route returns the
    rules-only result (clearly marked `aiUnavailable`) instead of hiding a known
    safety signal behind the sleeping card. With no rule findings, the sleeping
    card is still shown.
43. **Cache keys are provider-independent.** `ai:interaction:{food}:{profileHash}`
    and `ai:barcode:{code}:{profileHash}` never include a provider or model.
    Results are stored as `{ data, meta: { provider, model, storedAt } }`;
    `readCachedAiResult` also accepts legacy raw entries. Switching providers
    therefore keeps the cache warm, and the `source` field on a response is
    metadata for diagnostics, never part of a lookup.
44. **The benchmark is a dev script, not a build dependency.** `tsx` is a
    devDependency and `scripts/benchmark-models.ts` imports only pure modules
    (no `server-only`, Prisma or Redis). It reads `.env.local`/`.env` itself,
    never prints keys, validates real prompt output with the same zod schemas,
    and defaults to 5 runs per chain entry. `BENCHMARK_RUNS` and
    `BENCHMARK_IMAGE` are optional.
45. **Budget defaults are 50 s total / 20 s per call.** The old fixed 15 s
    timeout was below real free-tier latency (39–47 s observed for
    `openrouter/free`). The overall budget keeps a two-call photo flow under the
    route's 60 s `maxDuration`; the per-call timeout prevents one slow provider
    from consuming the whole chain. Both are env-tunable.
46. **OpenRouter remains the embedding provider only.** The pgvector column is
    `vector(1536)` and the configured embedding model lives on OpenRouter, so
    `src/lib/ai/openrouter.ts` now contains just `createEmbedding`. Text and
    vision completions all go through the multi-provider client/chain. If
    embeddings fail or are unconfigured, L3 is skipped silently.
47. **Model IDs are verified against live catalogs, not assumed.** The
    2026-12-07 run found `groq:llama-3.3-70b-versatile`,
    `nvidia:meta/llama-3.3-70b-instruct`,
    `nvidia:meta/llama-4-maverick-17b-128e-instruct` and
    `nvidia:google/gemma-3-27b-it` were no longer served. They were replaced
    with the closest current entries: `groq:qwen/qwen3.8-27b`,
    `nvidia:nvidia/nemotron-3.5-lightning-30b-a3b`,
    `nvidia:nvidia/nemotron-3.5-super-vl-120b-a12b` and
    `nvidia:google/gemma-3-12b-it`. `npm run list:models` and
    `npm run verify:chains` exist so this is a one-command check before a
    deploy, and the benchmark drops entries with no valid JSON.
48. **Reasoning output is cleaned, not parsed.** `gpt-oss`, Qwen3, Nemotron,
    DeepSeek-R1 and o-series models get 8,192 completion tokens and
    `max_completion_tokens`; other models get 2,048 and `max_tokens`.
    `reasoning` / `reasoning_content` / `thinking` fields are ignored, inline
    ` thinking…</think>` and harmony analysis blocks are stripped, and
    `parseModelJson` tries the cleaned text, then the first…last bracket span,
    then the final object. A 400 that names the rejected token field or
    `response_format` triggers one retry with the alternative.
49. **Redis is optional by construction.** `redisCall` is the only path to
    Upstash: 800 ms abort, no SDK retries, typed result, 3-failure/60 s local
    breaker. `AI_RATE_LIMIT_MAX` (default 15) is shared by the Redis limiter and
    the in-memory sliding window. The barcode product and negative marker share
    one `MGET`; negative results expire after 15 minutes; rule-only interaction
    answers are not cached and a text AVOID path makes no Redis call at all.
50. **The resilience test is a four-process script.** Each mode (live, invalid
    token, invalid URL, missing env) runs in a fresh process because `env` is
    parsed once at module load. Child stderr is suppressed because Upstash
    errors can contain request URLs; only PASS/FAIL lines are printed. Live
    cache keys are deleted, breaker keys expire in 5 s, and rate-limit keys
    expire with the one-hour window.
51. **Email/password sessions reuse the database session source of truth.**
    Auth.js `Credentials` in the installed beta always writes a JWT session, so
    the email routes create Prisma `Session` rows and cookies that Auth.js reads
    and rolls identically to Google sign-ins. Passwords use built-in `scrypt`
    with per-user salt and `timingSafeEqual`; no new dependency was added.
52. **User modes and body metrics live on `HealthProfile`.** `userMode` is
    nullable so first login can show a one-time mode gate; saving any profile
    change recomputes `profileHash` from the normalized safety lists. A changed
    `weightKg` also appends a `WeightLog` so the Trackers chart reflects it.
53. **Root is a role-aware route.** `src/app/page.tsx` renders the public
    landing page when unauthenticated and the authenticated dashboard + shell
    when signed in; the old `(app)/page.tsx` was removed to avoid a route
    conflict. Signed-in users on `/login` or `/signup` are redirected to `/`.
54. **Spring-mint theme tokens stay semantic.** Light/dark CSS variables were
    tuned to high-contrast mint on white, while the twilight tokens remain
    reserved for `AiSleepingState`. Primary buttons use darker button gradient
    stops so white text keeps AA contrast.
55. **Camera scanning is explicit and disposable.** The scanner lists cameras
    via `Html5Qrcode.getCameras()`, defaults to a labeled rear camera when
    present, lets the user switch devices, serializes stop/clear before starting
    another stream, uses a fresh reader node per attempt, and frees the camera on
    stop, unmount, camera switch and `visibilitychange`. Every failure (HTTPS,
    permission, missing/busy camera) shows recovery copy and a Retry button while
    manual barcode entry stays available.

---

## Deploying to Vercel

1. **Import the repo.** Framework preset **Next.js**, Node **20+**. Keep the
   default build command — `npm run build` maps to `next build --webpack`
   because Serwist needs webpack (Next 16 defaults to Turbopack).
2. **Set the environment variables** from the table above for Production,
   Preview and Development. `DATABASE_URL` is the pooled Neon string;
   `DIRECT_URL` is the direct string. Set `AUTH_URL` to the deployed HTTPS
   origin (e.g. `https://bitewise.example.com`) and use a real
   `AUTH_SECRET` (`openssl rand -base64 32`).
3. **Google OAuth:** in the Google Cloud console add
   `https://<your-domain>/api/auth/callback/google` as an authorised redirect
   URI (and `http://localhost:3000/api/auth/callback/google` for local dev).
4. **Database:** Neon includes pgvector. Apply migrations once against the
   production database with `npx prisma migrate deploy` (run it from a machine
   with `DATABASE_URL` and `DIRECT_URL` set, or add a deploy step). The initial
   migration runs `CREATE EXTENSION vector` and creates the HNSW cosine index;
   `20261225000000_add_password_and_profile_mode` adds `passwordHash`, `userMode`,
   `heightCm` and `weightKg`.
5. **Cache + AI:** create an Upstash Redis database and copy its REST URL/token.
   Set the provider keys you want (`GROQ_API_KEY`, `NVIDIA_API_KEY`,
   `OPENROUTER_API_KEY`) and put the same ordering you benchmarked into
   `AI_TEXT_CHAIN` / `AI_VISION_CHAIN`. Leave the three base URLs empty in
   production. Set a descriptive `OFF_USER_AGENT` with real contact details.
6. **AI function timeouts:** `/api/interactions` and `/api/barcode/[code]`
   export `maxDuration = 60`. `AI_TOTAL_BUDGET_MS` defaults to 50 s and
   `AI_CALL_TIMEOUT_MS` to 20 s, so a two-call photo flow stays inside the
   route budget. If your plan caps functions lower, reduce both values — the UX
   degrades to the sleeping card, never a crash.
7. **HTTPS is required** for the camera (`html5-qrcode`), service-worker
   registration and installability. Vercel provides it automatically. The
   `Permissions-Policy: camera=(self)` header is already set in
   `next.config.ts`.
8. **Smoke-test after the first deploy:**
   - `/` → landing page for visitors; `/signup` → create an email/password
     account, pick a user mode, and confirm the dashboard appears at `/`.
   - Reopen the browser/PWA and confirm the session still persists; sign out
     and confirm the spinner + redirect to `/login?loggedOut=1`.
   - `/login` → Google sign-in, then confirm the session survives a browser
     restart (60-day rolling cookie).
   - `/profile` → change display name, height/weight, mode and a safety field;
     confirm `profileHash` changes and the new weight appears in Trackers.
   - `/scanner` → camera permission prompt, camera picker when multiple
     cameras exist, manual barcode entry for `3017620422003`, and camera
     cleanup when switching tabs/cameras.
   - `/interactions` → a text check, then repeat it and confirm the `Cached`
     pill.
   - DevTools → Application → Manifest shows 192/512/maskable icons and the
     service worker is activated; go offline and reload to see `/~offline`.
   - A failing AI key still renders the "AI is Sleeping" card.

> The service worker is generated into `public/sw.js` during `next build`.
> `public/sw.js` and `public/sw.js.map` are git-ignored; do not commit them.

---

## Troubleshooting

**Local DNS cannot resolve `*.neon.tech`** (some routers/Pi-holes refuse the
CNAME). Prisma will report `P1001: Can't reach database server`. Fix the
resolver, or as a temporary workaround resolve the endpoint yourself and use
its IP with the endpoint id, e.g.:

```bash
# hostname: ep-abc123.c-5.ap-southeast-1.aws.neon.tech
# endpoint: ep-abc123, resolved IP: 1.2.3.4
DIRECT_URL="postgresql://user:pass@1.2.3.4:5432/neondb?sslmode=require&options=endpoint%3Dep-abc123" \
  npx prisma migrate deploy
```

`options=endpoint%3D<id>` replaces the SNI the driver would normally send.
Do not commit an IP-based URL — it changes when Neon rotates hosts.
