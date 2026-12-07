/**
 * Redis resilience test.
 *
 * Usage: npm run test:redis
 *
 * Runs the cache, rate-limit and circuit-breaker helpers in four modes:
 *   live          — real Upstash URL/token from .env
 *   invalid-token — real URL, wrong token
 *   invalid-url   — unreachable URL
 *   missing       — no Redis env vars
 *
 * Every mode must finish without throwing and must fall back as documented.
 * Prints PASS/FAIL per case only. Never prints the URL, token or error body.
 */

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { loadProjectEnv } from "./lib/env";

type Mode = "live" | "invalid-token" | "invalid-url" | "missing";

const MODES: Mode[] = ["live", "invalid-token", "invalid-url", "missing"];

function check(name: string, passed: boolean): boolean {
  console.log(`  ${name}: ${passed ? "PASS" : "FAIL"}`);
  return passed;
}

async function runMode(mode: Mode): Promise<boolean> {
  loadProjectEnv();

  if (mode === "invalid-token") {
    process.env.UPSTASH_REDIS_REST_TOKEN = "invalid-token-for-resilience-test";
  } else if (mode === "invalid-url") {
    process.env.UPSTASH_REDIS_REST_URL = "http://127.0.0.1:9";
  } else if (mode === "missing") {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  }

  // Import after the env mutation: `env` is parsed once at module load.
  const redis = await import("../src/lib/redis");
  const circuit = await import("../src/lib/ai/circuit");

  const live = mode === "live";
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let passed = true;

  // --- cache ---------------------------------------------------------------
  const cacheKey = `test:resilience:cache:${unique}`;
  const miss = await redis.cacheGetJson<{ value: number }>(cacheKey);
  await redis.cacheSetJson(cacheKey, { value: 1 }, 30);
  const hit = await redis.cacheGetJson<{ value: number }>(cacheKey);
  await redis.cacheDel(cacheKey);
  const afterDelete = await redis.cacheGetJson<{ value: number }>(cacheKey);

  if (live) {
    passed =
      check("cache: miss then hit", miss === null && hit?.value === 1) && passed;
    passed = check("cache: delete", afterDelete === null) && passed;
  } else {
    passed =
      check(
        "cache: read is a miss and write is skipped",
        miss === null && hit === null && afterDelete === null,
      ) && passed;
  }

  // --- rate limit ----------------------------------------------------------
  const max = Number(process.env.AI_RATE_LIMIT_MAX ?? 15) || 15;
  const userId = `test:resilience:user:${unique}`;
  let allowed = 0;
  let limited = false;

  for (let request = 0; request < max + 1; request += 1) {
    const result = await redis.consumeAiRateLimit(userId);
    if (result.allowed) {
      allowed += 1;
    } else {
      limited = result.reason === "rate_limit";
      break;
    }
  }

  passed =
    check(
      `rate limit: ${max} allowed, request ${max + 1} limited`,
      allowed === max && limited,
    ) && passed;

  // --- circuit breaker -----------------------------------------------------
  const entry = {
    provider: "groq" as const,
    model: `test:resilience:${unique}`,
  };
  await circuit.tripCircuit(entry, 5_000);
  const open = await circuit.isCircuitOpen(entry);
  passed = check("breaker: trip opens the circuit", open === true) && passed;

  return passed;
}

async function main(): Promise<void> {
  const childMode = process.argv[2] as Mode | undefined;

  if (childMode) {
    const ok = await runMode(childMode);
    process.exitCode = ok ? 0 : 1;
    return;
  }

  const filename = fileURLToPath(import.meta.url);
  const shim = resolve(dirname(filename), "server-only-shim.cjs");
  let allPassed = true;

  for (const mode of MODES) {
    console.log(`\n[${mode}]`);
    const child = spawnSync(
      process.execPath,
      ["--require", shim, "--import", "tsx", filename, mode],
      {
        cwd: process.cwd(),
        env: process.env,
        encoding: "utf8",
        timeout: 120_000,
      },
    );

    if (child.stdout) process.stdout.write(child.stdout);
    // Deliberately do not print stderr: it can contain request URLs/tokens.
    if (child.status !== 0) {
      console.log("  mode: FAIL");
      allPassed = false;
    }
  }

  console.log(`\n${allPassed ? "ALL MODES PASSED" : "SOME MODES FAILED"}`);
  process.exitCode = allPassed ? 0 : 1;
}

void main();
