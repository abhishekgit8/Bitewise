import { randomUUID } from "node:crypto";
import withSerwistInit from "@serwist/next";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Prisma's query engine must stay outside the bundle on Vercel.
  serverExternalPackages: ["@prisma/client"],
  // Conservative, framework-safe headers. CSP is intentionally omitted because
  // Next's inline bootstrap scripts need a nonce setup; add it later with a
  // nonce-aware middleware if you need CSP.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            // The scanner needs the camera on this origin only.
            value: "camera=(self), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

const withSerwist = withSerwistInit({
  swSrc: "src/sw.ts",
  swDest: "public/sw.js",
  // Next 16 defaults to Turbopack, which Serwist does not support. The build
  // script uses `next build --webpack`; dev runs with the SW disabled.
  disable: process.env.NODE_ENV === "development",
  cacheOnNavigation: true,
  reloadOnOnline: true,
  // The offline fallback must be precached, otherwise a navigation while
  // offline has nothing to serve. `/~offline` is prerendered at build time and
  // the revision changes on every build so clients pick up a fresh page.
  additionalPrecacheEntries: [
    { url: "/~offline", revision: randomUUID() },
  ],
});

export default withSerwist(nextConfig);
