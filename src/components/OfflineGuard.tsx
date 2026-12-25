"use client";

import { useEffect } from "react";
import { isClientOffline, ONLINE_ONLY_MESSAGE } from "@/lib/client-offline";

/**
 * Installs a same-origin mutation guard while offline so every write surface
 * receives a visible online-only error and no request is sent/queued.
 */
export function OfflineGuard() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const originalFetch = window.fetch.bind(window);
    const wrappedFetch: typeof window.fetch = async (input, init) => {
      const method = (
        init?.method ??
        (typeof Request !== "undefined" && input instanceof Request ? input.method : "GET")
      ).toUpperCase();
      if (method !== "GET" && method !== "HEAD" && isClientOffline()) {
        return new Response(JSON.stringify({ error: ONLINE_ONLY_MESSAGE }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      }
      return originalFetch(input, init);
    };
    window.fetch = wrappedFetch;
    return () => {
      if (window.fetch === wrappedFetch) window.fetch = originalFetch;
    };
  }, []);
  return null;
}
