import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  clearSessionCookies,
  getSessionTokenFromRequest,
} from "@/lib/session";

export async function POST(request: Request) {
  const token = getSessionTokenFromRequest(request);

  if (token) {
    try {
      await prisma.session.deleteMany({ where: { sessionToken: token } });
    } catch (error) {
      console.error("api/auth/logout session delete failed", error);
    }
  }

  const response = NextResponse.json({ ok: true });
  clearSessionCookies(response, request);
  return response;
}
