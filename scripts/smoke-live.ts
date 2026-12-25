const DEFAULT_TIMEOUT_MS = 60_000;
const DEFAULT_INTERVAL_MS = 2_000;
const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;

class TransientSmokeError extends Error {}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "unexpected error";
}

function parsePositiveIntEnv(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  if (!/^\d+$/.test(raw)) {
    throw new Error(`${name} must be a positive integer`);
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientStatus(status: number): boolean {
  return status === 404 || status >= 500;
}

async function withRetry<T>(
  label: string,
  timeoutMs: number,
  intervalMs: number,
  requestTimeoutMs: number,
  attempt: (perAttemptTimeoutMs: number) => Promise<T>,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  let lastError: Error | null = null;
  for (;;) {
    const remaining = deadline - Date.now();
    const perAttemptTimeoutMs = Math.max(
      1,
      Math.min(requestTimeoutMs, remaining > 0 ? remaining : requestTimeoutMs),
    );
    try {
      return await attempt(perAttemptTimeoutMs);
    } catch (error) {
      if (!(error instanceof TransientSmokeError)) throw error;
      lastError = error;
      const remainingAfterAttempt = deadline - Date.now();
      if (remainingAfterAttempt <= 0) break;
      await sleep(Math.min(intervalMs, remainingAfterAttempt));
      if (Date.now() >= deadline) break;
    }
  }
  throw lastError ?? new Error(`${label} failed`);
}

async function fetchAttempt(
  label: string,
  url: string,
  init: RequestInit,
  perAttemptTimeoutMs: number,
): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(perAttemptTimeoutMs) });
  } catch (error) {
    throw new TransientSmokeError(`${label} request failed: ${errorMessage(error)}`);
  }
}

async function readTextAttempt(
  label: string,
  response: Response,
): Promise<string> {
  try {
    return await response.text();
  } catch (error) {
    throw new TransientSmokeError(`${label} response body failed: ${errorMessage(error)}`);
  }
}

async function checkHealth(
  baseUrl: string,
  timeoutMs: number,
  intervalMs: number,
  requestTimeoutMs: number,
): Promise<void> {
  await withRetry("health check", timeoutMs, intervalMs, requestTimeoutMs, async (perAttemptTimeoutMs) => {
    const response = await fetchAttempt(
      "/api/health",
      `${baseUrl}/api/health`,
      {
        method: "GET",
        redirect: "manual",
        headers: { accept: "application/json" },
      },
      perAttemptTimeoutMs,
    );
    if (response.status !== 200) {
      const message = `/api/health returned HTTP ${response.status}, expected 200`;
      if (isTransientStatus(response.status)) throw new TransientSmokeError(message);
      throw new Error(message);
    }
    const text = await readTextAttempt("/api/health", response);
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      throw new Error(`/api/health did not return valid JSON (HTTP ${response.status})`);
    }
    const record = body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
    if (
      !record ||
      Object.keys(record).length !== 2 ||
      record.status !== "ok" ||
      record.database !== "ok"
    ) {
      throw new Error(
        `/api/health JSON was not exactly {"status":"ok","database":"ok"} (HTTP ${response.status})`,
      );
    }
  });
}

async function checkLogin(
  baseUrl: string,
  timeoutMs: number,
  intervalMs: number,
  requestTimeoutMs: number,
): Promise<void> {
  await withRetry("login check", timeoutMs, intervalMs, requestTimeoutMs, async (perAttemptTimeoutMs) => {
    const response = await fetchAttempt(
      "/login",
      `${baseUrl}/login`,
      {
        method: "GET",
        redirect: "manual",
        headers: { accept: "text/html" },
      },
      perAttemptTimeoutMs,
    );
    if (response.status !== 200) {
      const message = `/login returned HTTP ${response.status}, expected 200`;
      if (isTransientStatus(response.status)) throw new TransientSmokeError(message);
      throw new Error(message);
    }
    const html = await readTextAttempt("/login", response);
    if (!html.toLowerCase().includes("harbourline")) {
      throw new Error(`/login response did not contain harbourline (HTTP ${response.status})`);
    }
  });
}

async function main(): Promise<void> {
  const rawUrl = process.env.WORKER_URL?.trim();
  if (!rawUrl) {
    throw new Error("WORKER_URL is required");
  }
  const timeoutMs = parsePositiveIntEnv("SMOKE_LIVE_TIMEOUT_MS", DEFAULT_TIMEOUT_MS);
  const intervalMs = parsePositiveIntEnv("SMOKE_LIVE_INTERVAL_MS", DEFAULT_INTERVAL_MS);
  const requestTimeoutMs = parsePositiveIntEnv(
    "SMOKE_LIVE_REQUEST_TIMEOUT_MS",
    DEFAULT_REQUEST_TIMEOUT_MS,
  );
  const baseUrl = rawUrl.replace(/\/+$/, "");
  await checkHealth(baseUrl, timeoutMs, intervalMs, requestTimeoutMs);
  await checkLogin(baseUrl, timeoutMs, intervalMs, requestTimeoutMs);
  console.log(`Live smoke check passed for ${baseUrl}`);
}

main().catch((error: unknown) => {
  console.error(
    `Live smoke check failed: ${error instanceof Error ? error.message : "unexpected error"}`,
  );
  process.exitCode = 1;
});
