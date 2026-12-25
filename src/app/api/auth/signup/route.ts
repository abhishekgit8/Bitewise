import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  badRequest,
  firstZodMessage,
  serverError,
} from "@/lib/api";
import { signUpSchema } from "@/lib/schemas";
import { hashPassword } from "@/lib/password";
import {
  createDatabaseSession,
  setSessionCookie,
} from "@/lib/session";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const parsed = signUpSchema.safeParse(body);
  if (!parsed.success) return badRequest(firstZodMessage(parsed.error));

  const email = parsed.data.email;
  const name = parsed.data.name?.trim() || email.split("@")[0];

  try {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "An account with that email already exists. Try signing in." },
        { status: 409 },
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.user.create({
      data: { email, name, passwordHash },
      select: { id: true, name: true, email: true },
    });

    const session = await createDatabaseSession(user.id);
    const response = NextResponse.json(
      { ok: true, user },
      { status: 201 },
    );
    setSessionCookie(
      response,
      request,
      session.sessionToken,
      session.expires,
    );
    return response;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "An account with that email already exists. Try signing in." },
        { status: 409 },
      );
    }
    console.error("api/auth/signup failed", error);
    return serverError("Couldn't create your account right now.");
  }
}
