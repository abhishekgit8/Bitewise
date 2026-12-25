import "server-only";
import { randomBytes } from "node:crypto";
import type { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";

/**
 * Password sign-in sessions live in the same Prisma `Session` table Auth.js
 * uses for OAuth, so `auth()` (database strategy) sees them identically and
 * rolls their expiry on access with the same 60-day / 24-hour policy.
 */
export const SESSION_MAX_AGE_SECONDS = 60 * 24 * 60 * 60;

const DEV_COOKIE = "authjs.session-token";
const SECURE_COOKIE = "__Secure-authjs.session-token";

export function isSecureRequest(request: Request): boolean {
  const forwarded = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (forwarded) return forwarded === "https";

  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return env.AUTH_URL.startsWith("https://");
  }
}

export function sessionCookieName(secure: boolean): string {
  return secure ? SECURE_COOKIE : DEV_COOKIE;
}

export async function createDatabaseSession(userId: string): Promise<{
  sessionToken: string;
  expires: Date;
}> {
  const sessionToken = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);

  await prisma.session.create({
    data: { sessionToken, userId, expires },
  });

  return { sessionToken, expires };
}

export function setSessionCookie(
  response: NextResponse,
  request: Request,
  sessionToken: string,
  expires: Date,
): void {
  const secure = isSecureRequest(request);
  response.cookies.set({
    name: sessionCookieName(secure),
    value: sessionToken,
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    expires,
  });
}

export function clearSessionCookies(
  response: NextResponse,
  request: Request,
): void {
  const secure = isSecureRequest(request);
  for (const name of [DEV_COOKIE, SECURE_COOKIE]) {
    response.cookies.set({
      name,
      value: "",
      httpOnly: true,
      sameSite: "lax",
      secure: secure || name === SECURE_COOKIE,
      path: "/",
      maxAge: 0,
    });
  }
}

export function getSessionTokenFromRequest(request: Request): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;

  const cookies = new Map<string, string>();
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) cookies.set(key, decodeURIComponent(value));
  }

  return cookies.get(SECURE_COOKIE) ?? cookies.get(DEV_COOKIE) ?? null;
}
