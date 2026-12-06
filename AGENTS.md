# AGENTS.md

> Instructions for the AI coding agent (opencode). Read this whole file before writing any code. Follow the build phases in order, and do not skip the verification step at the end of each phase.

---

## 1. Project Overview

**VitalPlate** (working name) is a multi-user **Personal Health, Nutrition & Safety PWA**.

- Framework: **Next.js (App Router)**, **TypeScript (strict)**, **Tailwind CSS**
- Hosting: **Vercel** (serverless, so every route must be stateless)
- Users: many concurrent users, each with a private profile and logs

### Core design principles
1. **PWA-first, persistent sessions.** Installable on Android/iOS. After login the session must persist (rolling 60-day session) so daily users never have to log in again.
2. **AI-first safety, zero-crash fallback.** Food-Drug Interaction checks and Grocery Barcode Risk Scores use an LLM via OpenRouter. If tokens run out, a rate limit is hit, or the API fails or times out, the UI shows a cute, colorful **"AI is Sleeping"** screen. It must never show a raw error or a blank page.
3. **Scale and cost control.** Multi-layer caching (Service Worker, Upstash Redis, PostgreSQL + pgvector semantic cache) minimizes external calls and protects free-tier LLM quotas across concurrent users.
4. **Safety-sensitive domain.** Output about medications and allergies must be conservative. When unsure, return `CAUTION`, never `SAFE`. Always show a disclaimer.

---

## 2. Tech Stack

| Concern | Choice |
|---|---|
| Framework | Next.js 15/16 (App Router), React 19, TypeScript strict |
| PWA | `src/app/manifest.ts` + `@serwist/next` (`src/sw.ts` to `public/sw.js`) + `src/app/~offline/page.tsx` |
| Auth | Auth.js v5 (NextAuth) **or** Better Auth, with rolling HTTP-only cookie sessions |
| DB | PostgreSQL (Neon or Supabase, pooled via PgBouncer) + **Prisma** + **pgvector** |
| Cache / rate limit | Upstash Redis: `@upstash/redis` + `@upstash/ratelimit` |
| UI | Tailwind, `lucide-react`, `recharts`, `framer-motion` |
| Barcode | `html5-qrcode` with manual-entry fallback |
| Food data | Open Food Facts API v2 |
| AI | OpenRouter chat completions, `model: "openrouter/free"`, overridable via `OPENROUTER_MODEL` |
| Validation | `zod` for env vars, API inputs, and LLM JSON outputs |

### Known gotchas (handle these, do not discover them late)
- **Serwist + Next 16:** Next 16 uses Turbopack by default and `@serwist/next` needs webpack. Use `next build --webpack` (and `next dev --webpack` if the SW is needed in dev), or disable the SW in dev. Document the chosen scripts in the README.
- **Open Food Facts** requires a descriptive `User-Agent` header (e.g. `VitalPlate/1.0 (contact@example.com)`). Always send it.
- **Camera access** (`html5-qrcode`) only works on HTTPS or localhost. Show a friendly permission-denied state and always provide manual barcode entry.
- **`openrouter/free`** may not support embeddings. Use a separate configurable `OPENROUTER_EMBEDDING_MODEL`. If embedding fails, **skip the L3 semantic cache silently** and continue to the LLM. L3 must never block a request.
- **Prisma + serverless:** use a singleton client and a pooled `DATABASE_URL`, plus a `DIRECT_URL` for migrations. pgvector columns need `Unsupported("vector(1536)")` plus raw SQL for similarity queries.
- Never cache `/api/auth/*` or any mutation in the Service Worker.

---

## 3. Environment Variables (validate with zod in `src/lib/env.ts`)

```
DATABASE_URL=            # pooled
DIRECT_URL=              # direct, for prisma migrate
AUTH_SECRET=
AUTH_URL=
# OAuth and/or credentials provider keys as chosen (e.g. AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET)
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
OPENROUTER_API_KEY=
OPENROUTER_MODEL=openrouter/free
OPENROUTER_EMBEDDING_MODEL=      # optional; if empty, L3 semantic cache is disabled
OFF_USER_AGENT=VitalPlate/1.0 (you@example.com)
```

Provide a `.env.example`. The app must **fail fast with a clear message** if required vars are missing, except the optional ones above.

---

## 4. Multi-User System Design & Caching

### A. Caching hierarchy (mandatory)
1. **L1 - Service Worker (Serwist):** static assets, app shell, `/~offline` fallback.
2. **L2 - Upstash Redis (exact cache):**
   - Barcode product data: `off:barcode:{code}` → TTL **30 days** (shared across all users). Also cache "not found" for 1 day.
   - Personalized barcode AI analysis: `ai:barcode:{code}:{profileHash}` → TTL **7 days**
   - Text food-drug check: `ai:interaction:{normalizedFood}:{profileHash}` → TTL **7 days**
   - `profileHash = sha256(JSON of sorted, lowercased, trimmed medications + allergies + sensitivities)`. Recompute whenever the profile changes. Never put raw medication names in Redis keys; only the hash.
   - `normalizedFood` = lowercase, trimmed, punctuation stripped, whitespace collapsed.
3. **L3 - PostgreSQL + pgvector (semantic cache):**
   - On a Redis miss, embed the query and look for cosine similarity **> 0.94** with the same `profileHash`. If found, return it with `cached: true`.
   - After a fresh LLM answer, store the embedding + result.
4. **Persistence:** all user logs indexed by `(userId, createdAt)`.

**Flow for any AI request:** auth check → rate limit → Redis → pgvector → LLM → write back to Redis (+ pgvector). Failure at any cache layer degrades gracefully to the next layer.

### B. Concurrency and abuse protection
- Sliding-window limit via `@upstash/ratelimit` on every `/api/barcode/*` AI path and `/api/interactions`: **15 AI requests / hour / user**. On limit, return the `sleeping` union with reason `rate_limit`.
- Client-side image compression before upload: max side **1024px**, JPEG quality **0.75**. Reject server-side if the payload is over ~1.5 MB.
- All routes stateless, input validated by zod, always scoped by `session.user.id`.

---

## 5. Data Model (Prisma, sketch; refine as needed)

- `User`, `Account`, `Session` (per the auth library)
- `HealthProfile` (1:1 User): `medications String[]`, `allergies String[]`, `sensitivities String[]`, `profileHash String`, `updatedAt`
- `FoodLog` (userId, name, calories, protein, carbs, fat, source `MANUAL | TEMPLATE | SCANNER`, createdAt)
- `MealTemplate` (userId, name, macros)
- `Supplement` (userId, name) and `SupplementLog` (userId, supplementId, date, taken) with streak computed from logs
- `WorkoutLog` (userId, exercise, reps, sets, durationSec?, distanceKm?, createdAt)
- `HydrationLog`, `SleepLog` (hours, energy 1–5), `WeightLog`
- `ScanHistory` (userId, barcode, productName, riskScore, createdAt)
- `InteractionHistory` (userId, foodQuery, riskLevel, createdAt)
- `AiCacheEntry` (id, kind `INTERACTION | BARCODE`, key, profileHash, embedding `vector`, resultJson, createdAt) with an ivfflat/hnsw index on `embedding`

Indexes: `(userId, createdAt)` on every log table. Enable the `vector` extension via a migration.

---

## 6. Feature Modules

### Tab 1: Daily Nutrition & Supplements (`/nutrition`)
- Daily progress rings: Calories, Protein, Carbs, Fats (goals editable)
- One-tap recurring meal templates plus custom meal logging
- Supplement checklist with streak tracking

### Tab 2: Bodyweight Workouts (`/workouts`)
- Fast logger: push-ups, pull-ups, chin-ups, sit-ups, jumping jacks, running
- Personal records and 30-day volume trend chart (`recharts`)

### Tab 3: AI Food-Drug Interaction Checker (`/interactions`)
- **Safety Profile** editor: medications, food allergies, other sensitivities (chip/tag inputs). Saving recomputes `profileHash`.
- **Two input modes:**
  1. **Food photo:** user snaps or uploads. The vision step extracts dish name and likely ingredients (strict JSON).
  2. **Food name:** typed text.
- **Analysis step:** send `(foodName, ingredients, medications, allergies, sensitivities)` to the LLM. The output must validate against:

```ts
{
  riskLevel: "SAFE" | "CAUTION" | "AVOID",
  summary: string,                       // short plain-English verdict
  interactions: Array<{
    trigger: string,                     // the food/ingredient
    medicationOrAllergy: string,         // what it conflicts with
    severity: "LOW" | "MEDIUM" | "HIGH",
    reason: string,
    timingTip?: string                   // e.g. "separate by 2 hours"
  }>
}
```
- If the profile is empty, still run the check but prompt the user to complete their profile.
- Show a persistent banner: *"AI-assisted informational guidance, not medical advice. Consult your doctor or pharmacist."*
- Result card: color-coded risk badge (emerald / amber / rose), interaction list, cached indicator.

### Tab 4: AI Grocery Barcode Scanner (`/scanner`)
1. Scan with `html5-qrcode` (or manual entry), then validate the barcode (digits only, 8–14 length).
2. Fetch product from Redis, else Open Food Facts v2: name, brand, image, ingredients text, allergens, additives, nutriments per 100g, Nutri-Score/NOVA if present.
3. Send `(product, medications, allergies, sensitivities)` to the LLM. The output must validate against:

```ts
{
  riskScore: number,                     // 0-100, higher = better/safer for THIS user
  verdict: "GOOD" | "OKAY" | "POOR",
  alerts: Array<{ type: "ALLERGY" | "MEDICATION" | "SENSITIVITY", ingredient: string, reason: string }>,
  pros: Array<{ title: string, reason: string }>,
  cons: Array<{ title: string, reason: string }>
}
```
- UI: gauge (emerald ≥70 / amber 40–69 / rose <40), **alerts pinned at the top**, green Pros card, red/amber Cons card, product info, nutrition table, one-tap **"Log to Today's Nutrition"** button.
- Product not found: friendly empty state with a manual-entry option.
- Missing ingredients data: say so explicitly and lower confidence; do not guess.

### Tab 5: Extra Trackers (`/trackers`)
- Hydration (`+250ml` / `+500ml`), Sleep + Energy (hours + 1–5), Weight trend chart

### Home (`/`)
- Bento dashboard summarizing today: macros, hydration, supplements done, last workout, latest scan.

---

## 7. Resilient AI Wrapper & "AI is Sleeping" UI

- All LLM calls go through `src/lib/ai/openrouter.ts`:
  - 15-second timeout using `AbortController`
  - Request JSON output; strip code fences; parse; validate with zod; on parse failure retry **once** with a "return valid JSON only" nudge, then give up
  - Map failures: HTTP 429 → `rate_limit`, 402/quota text → `quota`, abort → `timeout`, anything else → `error`
  - Never throw to the UI. Return:

```ts
type AiResult<T> =
  | { status: "ok"; data: T; cached?: boolean }
  | { status: "sleeping"; reason: "rate_limit" | "quota" | "timeout" | "error" };
```
- Vision calls send the image as a base64 `image_url` content part.
- **Prompt rules for the system prompt:** respond only in the given JSON schema; never claim certainty; prefer `CAUTION` when unsure; do not invent medications or ingredients; do not give dosage instructions.
- **`src/components/ai/AiSleepingState.tsx`**, rendered whenever `status === "sleeping"`:
  - Cozy twilight/aurora gradient card
  - Animated SVG sleeping mascot/cloud with floating `Zzz` particles (`framer-motion`; respect `prefers-reduced-motion`)
  - Message: *"Our AI chef is taking a quick power nap 🌙 - free-tier energy is recharging!"*
  - **"Wake Up & Retry"** button (with a short cooldown)
  - On the Scanner page, still render the raw Open Food Facts ingredients and nutrition table below the card.

---

## 8. Auth & Session Persistence
- Rolling sessions: `maxAge = 60 days`, `updateAge = 24h`, HTTP-only, `secure`, `sameSite: "lax"` cookies.
- Prefer database-backed sessions, or JWT with rotation.
- Middleware protects all app routes and `/api/*` except auth. Unauthenticated users go to `/login`.
- Every query is scoped by `userId`. Never trust a client-supplied user id.
- Login page: at least one OAuth provider (Google) plus optional email/passkey. Keep it minimal.

---

## 9. PWA Requirements
- `manifest.ts`: name, short_name, `display: "standalone"`, theme/background colors, 192/512 and maskable icons, `start_url: "/"`.
- Service Worker via Serwist: precache the shell, runtime cache for static assets, offline fallback to `/~offline`.
- `InstallPrompt.tsx`: custom Add-to-Home-Screen banner (handle `beforeinstallprompt` on Android; show manual instructions on iOS Safari).
- Mobile-first layout with a bottom tab bar on mobile and a sidebar on desktop; safe-area padding for iOS.
- Offline: previously loaded pages display; mutations show a clear "you're offline" message (no silent loss).

---

## 10. Folder Structure

```text
src/
├── app/
│   ├── manifest.ts
│   ├── ~offline/page.tsx
│   ├── layout.tsx
│   ├── page.tsx
│   ├── (auth)/login/page.tsx
│   ├── nutrition/page.tsx
│   ├── workouts/page.tsx
│   ├── interactions/page.tsx
│   ├── scanner/page.tsx
│   ├── trackers/page.tsx
│   └── api/
│       ├── auth/[...nextauth]/route.ts
│       ├── profile/route.ts
│       ├── barcode/[code]/route.ts
│       ├── interactions/route.ts
│       ├── nutrition/route.ts
│       ├── workouts/route.ts
│       └── trackers/route.ts
├── sw.ts
├── middleware.ts
├── components/
│   ├── ui/                 # cards, gauges, pros/cons lists, chips, rings
│   ├── pwa/InstallPrompt.tsx
│   └── ai/AiSleepingState.tsx
└── lib/
    ├── env.ts
    ├── auth.ts
    ├── prisma.ts
    ├── redis.ts            # Redis + ratelimit helpers
    ├── vector.ts           # pgvector semantic cache
    ├── profileHash.ts
    ├── openfoodfacts.ts
    ├── schemas.ts          # shared zod schemas
    └── ai/
        ├── openrouter.ts
        └── prompts.ts
prisma/
└── schema.prisma
```

---

## 11. Build Phases (do in order; stop and verify after each)

1. **Scaffold:** Next.js + TS strict + Tailwind, env validation, Prisma + schema + pgvector migration, folder structure. *Verify: `npm run build` passes.*
2. **Auth + sessions:** provider, rolling cookies, middleware, login page, app shell with nav. *Verify: login persists across browser restart; protected routes redirect.*
3. **PWA:** manifest, Serwist SW, offline page, install prompt. *Verify: Lighthouse PWA/installability passes; offline fallback shows.*
4. **Profile + core trackers:** `/api/profile`, nutrition, workouts, trackers pages + APIs + charts + dashboard. *Verify: all CRUD works and is user-scoped.*
5. **AI core:** `openrouter.ts`, `AiSleepingState`, `redis.ts`, rate limiting, `profileHash`. *Verify: with a bad API key, the sleeping screen renders and nothing crashes.*
6. **Interaction checker:** text flow, then photo flow, then Redis + pgvector caching. *Verify: second identical query returns `cached: true`.*
7. **Barcode scanner:** OFF fetcher + cache, scan UI, AI score with pros/cons, log-to-nutrition. *Verify: a known barcode (e.g. `3017620422003`) renders; unknown barcode shows the empty state; AI failure still shows raw nutrition below the sleeping card.*
8. **Polish and hardening:** a11y, loading skeletons, error boundaries, README, `.env.example`, deploy notes for Vercel.

---

## 12. Coding Rules
- TypeScript strict; no `any` without a comment. Validate every external input and LLM output with zod.
- Server-only code (Prisma, Redis, OpenRouter key) must never be imported into client components.
- Small, focused components; shared schemas in `lib/schemas.ts` used by both server and client.
- Handle loading, empty, and error states on every screen.
- No secrets in code or logs. Never log medication/allergy data in plaintext.
- Keep dependencies minimal; do not add libraries outside Section 2 without a reason noted in the README.
- Commit-ready code: lint and typecheck clean (`npm run lint`, `npx tsc --noEmit`) at the end of every phase.

## 13. Definition of Done
- All five tabs and the dashboard work for multiple independent users.
- Session persists after closing and reopening the installed PWA.
- Every AI failure mode ends in the "AI is Sleeping" screen, never a crash.
- Repeated queries are served from cache (visible via the `cached` flag).
- The disclaimer appears on every AI result.
- README explains setup, env vars, scripts, and Vercel deployment.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
