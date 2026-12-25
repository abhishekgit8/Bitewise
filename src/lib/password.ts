import "server-only";
import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";
import { promisify } from "node:util";

/**
 * Password hashing with Node's built-in scrypt — no external dependency.
 * Format: `scrypt$N$r$p$saltHex$hashHex`.
 *
 * scrypt is memory-hard; the parameters below use ~16 MB per hash which is
 * comfortable on Vercel serverless while making offline guesses expensive.
 */
const KEY_LENGTH = 64;
const N = 16_384;
const R = 8;
const P = 1;
const MAX_MEM = 64 * 1024 * 1024;

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptOptions,
) => Promise<Buffer>;

function normalize(password: string): string {
  return password.normalize("NFKC");
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scrypt(normalize(password), salt, KEY_LENGTH, {
    N,
    r: R,
    p: P,
    maxmem: MAX_MEM,
  });
  return `scrypt$${N}$${R}$${P}$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;

  const costN = Number(parts[1]);
  const blockR = Number(parts[2]);
  const parallel = Number(parts[3]);
  if (
    !Number.isInteger(costN) ||
    !Number.isInteger(blockR) ||
    !Number.isInteger(parallel) ||
    costN <= 1 ||
    costN > 1_048_576 ||
    blockR <= 0 ||
    blockR > 32 ||
    parallel <= 0 ||
    parallel > 16
  ) {
    return false;
  }

  const salt = Buffer.from(parts[4], "hex");
  const expected = Buffer.from(parts[5], "hex");
  if (salt.length === 0 || expected.length < 16 || expected.length > 128) {
    return false;
  }

  try {
    const derived = await scrypt(
      normalize(password),
      salt,
      expected.length,
      { N: costN, r: blockR, p: parallel, maxmem: MAX_MEM },
    );
    return (
      derived.length === expected.length &&
      timingSafeEqual(derived, expected)
    );
  } catch {
    return false;
  }
}
