import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  badRequest,
  firstZodMessage,
  serverError,
} from "@/lib/api";
import { signInSchema } from "@/lib/schemas";
import { hashPassword, verifyPassword } from "@/lib/password";
import {
  createDatabaseSession,
  setSessionCookie,
} from "@/lib/session";

const INVALID_CREDENTIALS = "Email or password is incorrect.";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const parsed = signInSchema.safeParse(body);
  if (!parsed.success) return badRequest(firstZodMessage(parsed.error));

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true, name: true, email: true, passwordHash: true },
    });

    if (!user?.passwordHash) {
      // Spend the same scrypt work so a missing account is not obviously faster.
      await hashPassword(parsed.data.password);
      return NextResponse.json(
        { error: INVALID_CREDENTIALS },
        { status: 401 },
      );
    }

    const valid = await verifyPassword(
      parsed.data.password,
      user.passwordHash,
    );
    if (!valid) {
      return NextResponse.json(
        { error: INVALID_CREDENTIALS },
        { status: 401 },
      );
    }

    const session = await createDatabaseSession(user.id);
    const response = NextResponse.json({
      ok: true,
      user: { id: user.id, name: user.name, email: user.email },
    });
    setSessionCookie(
      response,
      request,
      session.sessionToken,
      session.expires,
    );
    return response;
  } catch (error) {
    console.error("api/auth/login failed", error);
    return serverError("Couldn't sign you in right now.");
  }
}
