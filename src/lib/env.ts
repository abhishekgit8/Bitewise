import "server-only";
import { z } from "zod";

/**
 * All environment variables are validated once, at import time. Any server
 * module that needs config imports `env` from here, so a missing or malformed
 * variable fails fast with a readable message instead of surfacing as a
 * confusing runtime error later.
 *
 * `.env.local` is gitignored. `.env.example` is the committed template.
 */

/** Treat an empty string as "not configured" so `.env.example` copies work. */
const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : undefined));

function baseUrlOr(fallback: string) {
  return z
    .string()
    .trim()
    .optional()
    .transform((value) =>
      value && value.length > 0 ? value.replace(/\/+$/, "") : fallback,
    );
}

/** Number env var that tolerates an empty string from the template. */
function envInt(fallback: number, min: number, max: number) {
  return z.preprocess(
    (value) => (value === "" || value === undefined ? undefined : value),
    z.coerce.number().int().min(min).max(max).default(fallback),
  );
}

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  // --- Database (Postgres + pgvector) -------------------------------------
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required (pooled connection string)")
    .refine((value) => value.startsWith("postgres"), {
      message: "DATABASE_URL must be a postgres:// connection string",
    }),
  DIRECT_URL: z
    .string()
    .min(1, "DIRECT_URL is required (direct connection, used for migrations)")
    .refine((value) => value.startsWith("postgres"), {
      message: "DIRECT_URL must be a postgres:// connection string",
    }),

  // --- Auth.js ------------------------------------------------------------
  AUTH_SECRET: z
    .string()
    .min(32, "AUTH_SECRET must be at least 32 characters (use `openssl rand -base64 32`)"),
  AUTH_URL: z.string().min(1, "AUTH_URL is required (e.g. http://localhost:3000)"),
  AUTH_GOOGLE_ID: z.string().min(1, "AUTH_GOOGLE_ID is required for Google sign-in"),
  AUTH_GOOGLE_SECRET: z
    .string()
    .min(1, "AUTH_GOOGLE_SECRET is required for Google sign-in"),

  // --- Upstash Redis (L2 exact cache + rate limiting) ---------------------
  // Optional: Redis is an optimization, not a dependency. When either value is
  // missing the app runs in no-Redis mode (no L2 cache, in-process rate limit
  // and circuit breaker) and logs a single startup warning.
  UPSTASH_REDIS_REST_URL: optionalString,
  UPSTASH_REDIS_REST_TOKEN: optionalString,
  /** AI requests allowed per user per hour (Redis or in-memory fallback). */
  AI_RATE_LIMIT_MAX: envInt(15, 1, 1_000),

  // --- AI providers (all optional; a provider without a key is skipped) ----
  GROQ_API_KEY: optionalString,
  GROQ_BASE_URL: baseUrlOr("https://api.groq.com/openai/v1"),
  NVIDIA_API_KEY: optionalString,
  NVIDIA_BASE_URL: baseUrlOr("https://integrate.api.nvidia.com/v1"),
  OPENROUTER_API_KEY: optionalString,
  OPENROUTER_MODEL: z.string().trim().min(1).default("openrouter/free"),
  OPENROUTER_BASE_URL: baseUrlOr("https://openrouter.ai/api/v1"),
  // Optional. When empty, the L3 pgvector semantic cache is skipped silently.
  OPENROUTER_EMBEDDING_MODEL: optionalString,

  // Ordered fallback chains: comma-separated `provider:model` entries.
  // Empty means "use the backward-compatible OpenRouter default".
  AI_TEXT_CHAIN: optionalString,
  AI_VISION_CHAIN: optionalString,
  // Overall request budget and per-provider-call timeout.
  AI_TOTAL_BUDGET_MS: envInt(50_000, 1_000, 120_000),
  AI_CALL_TIMEOUT_MS: envInt(20_000, 1_000, 120_000),

  // --- Open Food Facts ----------------------------------------------------
  OFF_USER_AGENT: z
    .string()
    .min(1, "OFF_USER_AGENT is required (e.g. BiteWise/1.0 (you@example.com))"),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  • ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");

    throw new Error(
      [
        "",
        "[BiteWise] Invalid environment configuration.",
        details,
        "",
        "Copy .env.example to .env.local and fill in the missing values.",
        "Generate AUTH_SECRET with: openssl rand -base64 32",
        "",
      ].join("\n"),
    );
  }

  return parsed.data;
}

export const env: Env = loadEnv();

/** True when the optional embedding model and an OpenRouter key are configured. */
export const embeddingsEnabled =
  env.OPENROUTER_EMBEDDING_MODEL !== undefined &&
  env.OPENROUTER_API_KEY !== undefined;
