import { test, expect } from "@playwright/test";
import { newClient } from "./support/http";

// AC-38 / AC-37 health regression on the local Next.js production server:
// /api/health is public, probes the database and returns the exact ok JSON.
test("AC-38 health: unauthenticated /api/health returns exact ok JSON on the healthy local production server", async () => {
  const anon = newClient();
  const res = await anon.get("/api/health");
  expect(res.status, "GET /api/health must return 200 without authentication").toBe(200);
  expect(res.headers.get("content-type") ?? "").toMatch(/application\/json/i);
  expect(res.json(), "/api/health body must be exactly { status: 'ok', database: 'ok' }").toEqual({
    status: "ok",
    database: "ok",
  });
  expect(res.text).not.toMatch(/stack|scrypt|harbourline_session|demo1234/i);
});

// AC-38/AC-37 production privacy: the production login page must not advertise
// local demo credentials or demo accounts.
test("AC-38/AC-37 production login: /login HTML does not expose demo credentials or demo accounts", async () => {
  const anon = newClient();
  const res = await anon.get("/login", { headers: { accept: "text/html" } });
  expect(res.status, "GET /login must return 200 without authentication").toBe(200);
  expect(res.headers.get("content-type") ?? "").toMatch(/text\/html/i);
  expect(res.text).toMatch(/harbourline/i);
  expect(res.text).not.toMatch(/demo1234|maya@kestrel\.test|owen@kestrel\.test|demo workspace:/i);
});
