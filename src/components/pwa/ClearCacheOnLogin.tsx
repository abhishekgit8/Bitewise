"use client";

import { useEffect } from "react";

/**
 * Remove cached authenticated pages/RSC payloads when the login screen mounts.
 *
 * The service worker keeps the app working offline, but on a shared device the
 * next person must not be able to read the previous user's cached pages. We
 * clear every runtime cache and keep only the precache (static shell + offline
 * page), which contains no user data.
 */
export function ClearCacheOnLogin() {
  useEffect(() => {
    if (!("caches" in window)) return;

    void (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => !key.includes("precache"))
          .map((key) => caches.delete(key)),
      );
    })();
  }, []);

  return null;
}
