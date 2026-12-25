import { ONLINE_ONLY_MESSAGE, SHELL_CACHE_NAME } from "./offline";

export { ONLINE_ONLY_MESSAGE };

export function isClientOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

export async function syncServiceWorkerUser(userId: number): Promise<void> {
  if (process.env.NODE_ENV !== "production") return;
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const target = navigator.serviceWorker.controller ?? registration.active;
    target?.postMessage({ type: "harbourline:set-user", userId });
  } catch {
    // Service worker may not be available (dev/private mode); app still works online.
  }
}

export async function clearUserCaches(): Promise<void> {
  if (typeof caches !== "undefined") {
    try {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith("harbourline-user-"))
          .map((name) => caches.delete(name)),
      );
      const shell = await caches.open(SHELL_CACHE_NAME);
      await shell.delete("/__harbourline-current-user__");
    } catch {
      // Cache storage may be unavailable; logout still clears server session.
    }
  }
  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    try {
      const message = { type: "harbourline:clear-user" };
      navigator.serviceWorker.controller?.postMessage(message);
      const registration = await navigator.serviceWorker.getRegistration();
      registration?.active?.postMessage(message);
    } catch {
      // Best-effort notification to the service worker.
    }
  }
}
