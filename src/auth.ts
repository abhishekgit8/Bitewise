import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";

/**
 * Auth.js v5 with database sessions.
 *
 * Database sessions are used (not JWT) so a session can be revoked server-side
 * and so the `Session` table is the single source of truth. Auth.js extends a
 * session's expiry back to `maxAge` on access, at most once per `updateAge`, and
 * re-issues the cookie — which is exactly the rolling 60-day behaviour we want.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers: [
    Google({
      clientId: env.AUTH_GOOGLE_ID,
      clientSecret: env.AUTH_GOOGLE_SECRET,
    }),
  ],
  secret: env.AUTH_SECRET,
  trustHost: true,
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: {
    // Rolling session: stays valid for 60 days of inactivity, refreshed at most
    // once per day. Cookie flags (httpOnly, sameSite=lax, secure in production,
    // maxAge) come from Auth.js defaults and are set from this config.
    strategy: "database",
    maxAge: 60 * 24 * 60 * 60,
    updateAge: 24 * 60 * 60,
  },
  callbacks: {
    session({ session, user }) {
      // The Prisma adapter returns the full User row, including `passwordHash`.
      // Rebuild the client session with display fields only so DB-only secrets
      // never reach the browser or RSC payloads.
      return {
        expires: session.expires,
        user: {
          id: user.id,
          name: session.user?.name ?? user.name ?? null,
          email: session.user?.email ?? user.email ?? null,
          image: session.user?.image ?? user.image ?? null,
        },
      };
    },
  },
});
