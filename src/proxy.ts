import { NextResponse, type NextRequest } from "next/server";

/**
 * Edge-safe route protection.
 *
 * Middleware runs on the Edge runtime, where Prisma cannot. So this check only
 * looks for the presence of the Auth.js session cookie and keeps unauthenticated
 * users out. The real session is validated (and rolled) server-side in
 * `src/app/(app)/layout.tsx` and in every API route.
 *
 * Cookie names: `authjs.session-token` over http (local) and
 * `__Secure-authjs.session-token` over https (production).
 */
const SESSION_COOKIES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
] as const;

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Public pages: the landing page and auth screens. `/` renders the landing
  // page for visitors and the dashboard for signed-in users, so it must stay
  // reachable without a cookie.
  if (
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/~offline"
  ) {
    return NextResponse.next();
  }

  const hasSessionCookie = SESSION_COOKIES.some((name) =>
    request.cookies.has(name),
  );

  if (hasSessionCookie) {
    return NextResponse.next();
  }

  // API routes answer with JSON so clients can handle it; pages redirect.
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const loginUrl = new URL("/login", request.nextUrl);
  loginUrl.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    /*
     * Protect everything except:
     * - Auth.js endpoints (must stay reachable to sign in/out)
     * - Next static/image assets and the favicon
     * - the offline fallback (must work without a session or network)
     * - PWA assets (manifest, service worker, icons)
     */
    "/((?!api/auth|_next/static|_next/image|favicon.ico|icons/|manifest.webmanifest|sw.js|~offline).*)",
  ],
};
