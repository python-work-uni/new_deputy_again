// Pure offline cache naming/endpoint helpers (no DB/React imports).

export const SHELL_CACHE_NAME = "harbourline-shell-v2";
export const USER_CACHE_PREFIX = "harbourline-user-";
export const USER_CACHE_VERSION = "v2";
export const CACHEABLE_API_PATHS = [
  "/api/schedule",
  "/api/calendar",
  "/api/timesheets",
] as const;
export const ONLINE_ONLY_MESSAGE =
  "You are offline. This action requires an online connection.";

export function userCacheName(userId: number): string {
  if (typeof userId !== "number" || !Number.isSafeInteger(userId) || userId <= 0) {
    throw new Error("userId must be a positive integer");
  }
  return `${USER_CACHE_PREFIX}${userId}-${USER_CACHE_VERSION}`;
}

export function isUserCacheName(name: string): boolean {
  return typeof name === "string" && /^harbourline-user-[0-9]+-v2$/.test(name);
}

export function isCacheableApiRequest(method: string, pathname: string): boolean {
  if (typeof method !== "string" || method.toUpperCase() !== "GET") return false;
  return (CACHEABLE_API_PATHS as readonly string[]).includes(pathname);
}
