async function checkHealth(baseUrl: string): Promise<void> {
  const response = await fetch(`${baseUrl}/api/health`, {
    method: "GET",
    redirect: "manual",
    headers: { accept: "application/json" },
  });
  if (response.status !== 200) {
    throw new Error(`/api/health returned HTTP ${response.status}, expected 200`);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error("/api/health did not return valid JSON");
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
    throw new Error('/api/health JSON was not exactly {"status":"ok","database":"ok"}');
  }
}

async function checkLogin(baseUrl: string): Promise<void> {
  const response = await fetch(`${baseUrl}/login`, {
    method: "GET",
    redirect: "manual",
    headers: { accept: "text/html" },
  });
  if (response.status !== 200) {
    throw new Error(`/login returned HTTP ${response.status}, expected 200`);
  }
  const html = await response.text();
  if (!html.toLowerCase().includes("harbourline")) {
    throw new Error("/login response did not contain harbourline");
  }
}

async function main(): Promise<void> {
  const rawUrl = process.env.WORKER_URL?.trim();
  if (!rawUrl) {
    throw new Error("WORKER_URL is required");
  }
  const baseUrl = rawUrl.replace(/\/+$/, "");
  await checkHealth(baseUrl);
  await checkLogin(baseUrl);
  console.log(`Live smoke check passed for ${baseUrl}`);
}

main().catch((error: unknown) => {
  console.error(
    `Live smoke check failed: ${error instanceof Error ? error.message : "unexpected error"}`,
  );
  process.exitCode = 1;
});
