"use client";

import { useEffect } from "react";

/**
 * Next.js injects its own route announcer with role="alert" into a shadow root.
 * Our forms and page feedback use explicit role="alert" / role="status"
 * messages, and queries by role must resolve unambiguously, so keep the router
 * announcer as a polite log live region instead.
 */
export function RouteAnnouncerGuard() {
  useEffect(() => {
    function normalizeRouteAnnouncers() {
      const containers = document.getElementsByTagName("next-route-announcer");
      for (const container of Array.from(containers)) {
        const announcer = container.shadowRoot?.querySelector('[role="alert"]');
        if (announcer) {
          announcer.setAttribute("role", "log");
          announcer.setAttribute("aria-live", "polite");
        }
      }
    }

    normalizeRouteAnnouncers();
    const observer = new MutationObserver(normalizeRouteAnnouncers);
    observer.observe(document.body, { childList: true, subtree: true });
    const timeout = window.setTimeout(normalizeRouteAnnouncers, 0);
    return () => {
      observer.disconnect();
      window.clearTimeout(timeout);
    };
  }, []);

  return null;
}
