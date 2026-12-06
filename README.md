# VitalPlate

A multi-user **personal health, nutrition and safety PWA**. Track meals,
workouts and supplements; check food against your medications and allergies;
scan grocery barcodes for a personalised risk score.

Built with Next.js (App Router), TypeScript (strict), Tailwind CSS, Prisma +
Postgres/pgvector, Upstash Redis and OpenRouter. Designed for Vercel
serverless, so every route is stateless and every query is scoped to the
signed-in user.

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

**Phase 5 note:** `src/lib/ai/openrouter.ts` never throws — every failure maps
to `{ status: "sleeping", reason }`, with one JSON-repair retry, a 15 s
`AbortController` timeout and code-fence stripping. `src/lib/redis.ts` is
fail-soft: an unreachable Upstash instance returns cache misses and *allows*
AI requests (the L2 outage must not break the feature), and the sliding-window
limiter is 15 AI requests/hour/user. `AiSleepingState` renders all four reasons
with reduced-motion support. Verified with the placeholder OpenRouter key: the
request returned `sleeping/error` in ~300 ms and the preview page rendered every
sleeping variant. Real caching/rate-limit behaviour is blocked on real Upstash
credentials (still placeholders).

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
applies the same 15/hour rate limit, then reads the product from L2
(`off:barcode:{code}`, 30 days; `off:missing:{code}`, 1 day) before falling back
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

## Definition of Done

- [x] Five tabs + dashboard work for independent users, every query scoped by
      `session.user.id`.
- [x] Rolling 60-day HTTP-only session; middleware gate + database validation.
- [x] Every AI failure mode (rate limit, quota, timeout, bad JSON, network)
      ends in the "AI is Sleeping" card with a retry — never a crash.
- [x] Repeated queries are served from cache with a visible `cached` flag
      (L2 exact; L3 semantic for text/photo checks).
- [x] The medical disclaimer appears on every AI result and on every AI form.
- [x] Barcode scanning shows raw Open Food Facts data even when the AI sleeps.
- [x] PWA manifest, icons, service worker, offline fallback and install prompt.
- [x] Loading skeletons, error boundaries, 404, a11y audit, security headers.
- [x] README covers setup, env vars, scripts, decisions and Vercel deployment.
- [ ] Real Google sign-in (blocked on OAuth credentials), real Upstash
      cache/rate-limit behaviour (placeholder credentials), and install-prompt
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
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | yes | L2 cache + rate limiting |
| `OPENROUTER_API_KEY` | yes | AI calls |
| `OPENROUTER_MODEL` | no | Defaults to `openrouter/free` |
| `OPENROUTER_BASE_URL` | no | Empty ⇒ `https://openrouter.ai/api/v1`; set for a gateway or local mock |
| `OPENROUTER_EMBEDDING_MODEL` | no | Empty ⇒ L3 semantic cache disabled |
| `OFF_USER_AGENT` | yes | Descriptive UA for Open Food Facts, e.g. `VitalPlate/1.0 (you@example.com)` |

`.env` / `.env.local` are gitignored; `.env.example` is the committed
template. Never put real secrets in the repo.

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

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | `next dev --webpack` (SW stays disabled in dev) |
| `npm run build` | `next build --webpack` (webpack is required for Serwist in Phase 3) |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint (flat config) over the repo |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run db:migrate` | Create/apply a migration in development |
| `npm run db:deploy` | Apply committed migrations (CI/Vercel) |
| `npm run db:validate` | Validate `prisma/schema.prisma` |
| `npm run db:studio` | Prisma Studio |

---

## Architecture

- **Caching hierarchy** — L1 Service Worker (shell + offline), L2 Upstash Redis
  (exact keys, 7–30 day TTLs, keyed by `profileHash`, never raw medication
  names), L3 Postgres + pgvector (cosine similarity > 0.94 among entries with
  the same `profileHash`). A failure at any layer degrades to the next; L3
  never blocks a request.
- **AI wrapper** — `src/lib/ai/openrouter.ts` (Phase 5): 15s timeout, JSON-only
  prompts, zod validation, one retry on a parse failure, failures mapped to a
  `sleeping` result (`rate_limit` / `quota` / `timeout` / `error`) that renders
  `AiSleepingState` instead of an error page.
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
    └── ai/            # openrouter wrapper + prompts
prisma/
├── schema.prisma
└── migrations/
    ├── 20261206000000_init/
    └── 20261206010000_add_profile_goals/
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
20. **AI wrapper failure policy.** `requestJson` maps HTTP 429 → `rate_limit`,
    402 / quota wording → `quota`, `AbortError` → `timeout`, everything else
    → `error`, and returns `{ status: "sleeping" }` instead of throwing. A
    malformed/invalid-JSON answer gets exactly one retry with a "valid JSON
    only" nudge. The UI therefore has one failure surface, never a raw error.
21. **Redis is fail-soft.** Every L2 operation is wrapped: an unreachable or
    misconfigured Upstash returns a cache miss and the rate limiter fails
    open, so an L2 outage degrades cost protection rather than breaking AI.
    This is deliberate — L2 must never turn a request into an error page.
22. **Secrets stay out of the repo.** `.env` is local-only and git-ignored;
    `.env.example` ships placeholders. A placeholder OpenRouter key makes every
    AI call return `sleeping/error`, which is handy for testing the failure
    path; `npm run dev` / `npm run build` never require live AI credentials.
23. **L3 uses raw SQL, not Prisma typed queries.** `AiCacheEntry.embedding` is
    an `Unsupported("vector(1536)")` column, so `src/lib/vector.ts` uses
    `$queryRaw` / `$executeRaw` with a `'[…]'::vector` parameter. The lookup is
    `1 - (embedding <=> $1) >= 0.94` filtered by `kind = INTERACTION` and the
    same `profileHash`, ordered by cosine distance with `LIMIT 1`. Both helpers
    swallow errors and return a miss so L3 can never block a request.
24. **Cache lookup is ordered exactly as §4 describes** — auth, rate limit,
    L2, L3, LLM. The rate limit therefore also applies to cache hits. That is
    intentional abuse protection on an endpoint where a caller could otherwise
    enumerate foods cheaply; real AI spend is still protected because a hit
    never calls the model. Revisit if 15/hour feels tight for cached checks.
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
28. **`OPENROUTER_BASE_URL` is optional.** It defaults to
    `https://openrouter.ai/api/v1` and exists for two reasons: running an
    OpenRouter-compatible gateway, and pointing the app at local fake
    OpenRouter/Upstash servers to exercise the real L2/L3 flow without live
    credentials. Trailing slashes are trimmed so `/chat/completions` and
    `/embeddings` resolve correctly. Leave it empty in production.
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
    1 day so repeated scans of an unknown item do not hammer Open Food Facts.
    A network/server failure is *not* cached — only a genuine not-found is.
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

---

## Deploying to Vercel

1. **Import the repo.** Framework preset **Next.js**, Node **20+**. Keep the
   default build command — `npm run build` maps to `next build --webpack`
   because Serwist needs webpack (Next 16 defaults to Turbopack).
2. **Set the environment variables** from the table above for Production,
   Preview and Development. `DATABASE_URL` is the pooled Neon string;
   `DIRECT_URL` is the direct string. Set `AUTH_URL` to the deployed HTTPS
   origin (e.g. `https://vitalplate.example.com`) and use a real
   `AUTH_SECRET` (`openssl rand -base64 32`).
3. **Google OAuth:** in the Google Cloud console add
   `https://<your-domain>/api/auth/callback/google` as an authorised redirect
   URI (and `http://localhost:3000/api/auth/callback/google` for local dev).
4. **Database:** Neon includes pgvector. Apply migrations once against the
   production database with `npx prisma migrate deploy` (run it from a machine
   with `DATABASE_URL` and `DIRECT_URL` set, or add a deploy step). The initial
   migration runs `CREATE EXTENSION vector` and creates the HNSW cosine index.
5. **Cache + AI:** create an Upstash Redis database and copy its REST URL/token.
   Leave `OPENROUTER_BASE_URL` empty in production. Set a descriptive
   `OFF_USER_AGENT` with real contact details.
6. **AI function timeouts:** `/api/interactions` and `/api/barcode/[code]`
   export `maxDuration = 60`. The wrapper itself times out at 15 s, so if your
   plan caps functions lower, reduce `maxDuration` — the UX degrades to the
   sleeping card, never a crash.
7. **HTTPS is required** for the camera (`html5-qrcode`), service-worker
   registration and installability. Vercel provides it automatically. The
   `Permissions-Policy: camera=(self)` header is already set in
   `next.config.ts`.
8. **Smoke-test after the first deploy:**
   - `/login` → Google sign-in, then confirm the session survives a browser
     restart (60-day rolling cookie).
   - `/scanner` → camera permission prompt + manual barcode entry for
     `3017620422003`.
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
