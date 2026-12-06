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
  UPSTASH_REDIS_REST_URL: z
    .string()
    .min(1, "UPSTASH_REDIS_REST_URL is required"),
  UPSTASH_REDIS_REST_TOKEN: z
    .string()
    .min(1, "UPSTASH_REDIS_REST_TOKEN is required"),

  // --- OpenRouter (AI) ----------------------------------------------------
  OPENROUTER_API_KEY: z.string().min(1, "OPENROUTER_API_KEY is required"),
  OPENROUTER_MODEL: z.string().min(1).default("openrouter/free"),
  // Optional. Defaults to the public API; useful for a self-hosted gateway.
  OPENROUTER_BASE_URL: z
    .string()
    .trim()
    .optional()
    .transform((value) =>
      value && value.length > 0
        ? value.replace(/\/+$/, "")
        : "https://openrouter.ai/api/v1",
    ),
  // Optional. When empty, the L3 pgvector semantic cache is skipped silently.
  OPENROUTER_EMBEDDING_MODEL: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),

  // --- Open Food Facts ----------------------------------------------------
  OFF_USER_AGENT: z
    .string()
    .min(1, "OFF_USER_AGENT is required (e.g. VitalPlate/1.0 (you@example.com))"),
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
        "[VitalPlate] Invalid environment configuration.",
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

/** True when the optional embedding model is configured (L3 cache enabled). */
export const embeddingsEnabled = env.OPENROUTER_EMBEDDING_MODEL !== undefined;
