/* harbourline Phase 5 service worker: shell precache v2, network-first
 * per-user caching of authenticated schedule/calendar/timesheet GETs,
 * read-only offline fallback and no mutation caching/queueing.
 */
const CACHE_NAME = "harbourline-shell-v2";
const USER_CACHE_PREFIX = "harbourline-user-";
const USER_CACHE_VERSION = "v2";
const CACHEABLE_API_PATHS = ["/api/schedule", "/api/calendar", "/api/timesheets"];
const CURRENT_USER_KEY = "/__harbourline-current-user__";
const SHELL_ASSETS = [
  "/offline",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
];

let currentUserId = null;
const pendingCacheableResponses = [];

function userCacheName(userId) {
  return `${USER_CACHE_PREFIX}${userId}-${USER_CACHE_VERSION}`;
}

function offlineJson(status, message) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function cacheableRequest(url) {
  return new Request(url, { method: "GET" });
}

async function persistCurrentUser(userId) {
  currentUserId = userId;
  const cache = await caches.open(CACHE_NAME);
  await cache.put(
    CURRENT_USER_KEY,
    new Response(JSON.stringify({ userId }), {
      headers: { "Content-Type": "application/json" },
    }),
  );
}

async function clearStoredCurrentUser() {
  currentUserId = null;
  pendingCacheableResponses.length = 0;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.delete(CURRENT_USER_KEY);
  } catch {
    // Shell cache may not exist yet.
  }
}

async function resolveCurrentUserId() {
  if (currentUserId !== null) return currentUserId;
  try {
    const cache = await caches.open(CACHE_NAME);
    const response = await cache.match(CURRENT_USER_KEY);
    if (response) {
      const data = await response.json();
      if (
        typeof data.userId === "number" &&
        Number.isSafeInteger(data.userId) &&
        data.userId > 0
      ) {
        currentUserId = data.userId;
        return currentUserId;
      }
    }
  } catch {
    // Ignore unreadable state and wait for the page hook to sync the user.
  }
  return null;
}

async function flushPendingCacheableResponses(userId) {
  if (pendingCacheableResponses.length === 0) return;
  const cache = await caches.open(userCacheName(userId));
  const pending = pendingCacheableResponses.splice(0, pendingCacheableResponses.length);
  for (const item of pending) {
    try {
      await cache.put(cacheableRequest(item.url), item.response);
    } catch {
      // Ignore individual cache write failures.
    }
  }
}

async function handleCacheableApiFetch(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const userId = await resolveCurrentUserId();
      if (userId !== null) {
        try {
          const cache = await caches.open(userCacheName(userId));
          await cache.put(cacheableRequest(request.url), response.clone());
        } catch {
          // Cache storage full/unavailable; still return the online response.
        }
      } else {
        pendingCacheableResponses.push({
          url: request.url,
          response: response.clone(),
        });
      }
    }
    return response;
  } catch {
    const userId = await resolveCurrentUserId();
    if (userId !== null) {
      try {
        const cache = await caches.open(userCacheName(userId));
        const cached = await cache.match(cacheableRequest(request.url));
        if (cached) return cached;
      } catch {
        // Fall through to offline JSON error.
      }
    }
    return offlineJson(503, "Offline and no cached data available");
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("harbourline-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => {
        currentUserId = null;
        return self.clients.claim();
      }),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (
    data.type === "harbourline:set-user" &&
    typeof data.userId === "number" &&
    Number.isSafeInteger(data.userId) &&
    data.userId > 0
  ) {
    const userId = data.userId;
    event.waitUntil(
      (async () => {
        await persistCurrentUser(userId);
        try {
          const keys = await caches.keys();
          const stale = keys.filter(
            (key) =>
              key.startsWith(USER_CACHE_PREFIX) && key !== userCacheName(userId),
          );
          await Promise.all(stale.map((key) => caches.delete(key)));
        } catch {
          // Cache cleanup is best-effort.
        }
        await flushPendingCacheableResponses(userId);
      })(),
    );
    return;
  }
  if (data.type === "harbourline:clear-user") {
    event.waitUntil(
      (async () => {
        await clearStoredCurrentUser();
        try {
          const keys = await caches.keys();
          const userCaches = keys.filter((key) => key.startsWith(USER_CACHE_PREFIX));
          await Promise.all(userCaches.map((key) => caches.delete(key)));
        } catch {
          // Cache cleanup is best-effort.
        }
      })(),
    );
  }
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/api/")) {
    if (CACHEABLE_API_PATHS.includes(url.pathname)) {
      event.respondWith(handleCacheableApiFetch(request));
    }
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);
        if (cached) return cached;
        const offline = await cache.match("/offline");
        return (
          offline ||
          new Response("Offline", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          })
        );
      }),
    );
    return;
  }

  event.respondWith(
    fetch(request).catch(async () => {
      const cached = await caches.match(request);
      return (
        cached ||
        new Response("", { status: 504, headers: { "Content-Type": "text/plain; charset=utf-8" } })
      );
    }),
  );
});
