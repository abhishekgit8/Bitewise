import { defaultCache } from "@serwist/next/worker";
import { NetworkOnly, Serwist } from "serwist";
import type { PrecacheEntry } from "serwist";

/**
 * L1 cache.
 *
 * - Precache: app shell, static assets, the offline page.
 * - Never touch mutations or `/api/*`: API responses are user-scoped and must
 *   not be replayed, and `api/auth` must never be cached.
 * - `defaultCache` then adds NetworkFirst for documents/RSC, CacheFirst for
 *   static assets, and expiry rules. Cached authenticated pages are cleared by
 *   `ClearCacheOnLogin` whenever the login screen mounts.
 *
 * The Serwist webpack plugin injects `self.__SW_MANIFEST` into this bundle.
 */
declare global {
  interface Window {
    __SW_MANIFEST?: (PrecacheEntry | string)[];
  }
}

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      matcher: ({ request }) => request.method !== "GET",
      handler: new NetworkOnly(),
    },
    {
      matcher: ({ url, sameOrigin }) =>
        sameOrigin && url.pathname.startsWith("/api/"),
      handler: new NetworkOnly(),
    },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

serwist.addEventListeners();
