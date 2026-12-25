/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect } from "@playwright/test";
import type { ApiResponse } from "./http";

const STACK_OR_HASH_PATTERNS = [
  /\bat\s+[\w$.<>]+\s*\([^)]*:\d+:\d+\)/,
  /\.(?:ts|tsx|mjs|cjs|js):\d+:\d+/,
  /\bpassword_hash\b/i,
  /\bpasswordHash\b/,
  /\btoken_hash\b/i,
  /\btokenHash\b/,
  /\$2[aby]\$\d\d\$/,
  /\bscrypt\b[^\n]*\bhex\b/i,
];

export function expectNoInternalLeak(text: string, extraSecrets: string[] = []): void {
  for (const pattern of STACK_OR_HASH_PATTERNS) {
    expect(text, `response leaked implementation detail matching ${pattern}`).not.toMatch(pattern);
  }
  expect(text, "response leaked demo plaintext password").not.toContain("demo1234");
  for (const secret of extraSecrets) {
    if (secret && secret.length >= 8) {
      expect(text, "response leaked a secret/token value").not.toContain(secret);
    }
  }
  expect(text, "response contains HTML/error stack markup").not.toMatch(/<pre>|<html/i);
}

export function expectJsonError(
  res: ApiResponse,
  allowedStatus: number | number[],
  opts: { extraSecrets?: string[] } = {},
): string {
  const allowed = Array.isArray(allowedStatus) ? allowedStatus : [allowedStatus];
  expect(allowed, `expected one of ${allowed.join("/")} but got ${res.status}: ${res.text}`).toContain(
    res.status,
  );
  expect(res.headers.get("content-type") ?? "", "error response must be JSON").toMatch(
    /application\/json/i,
  );
  const body = res.json();
  expect(body, `error response body must be JSON: ${res.text}`).toBeTruthy();
  expect(typeof body.error, `error response must use { error: string }: ${res.text}`).toBe("string");
  expect(body.error.trim().length, "error message must not be empty").toBeGreaterThan(0);
  expectNoInternalLeak(res.text, opts.extraSecrets);
  return body.error as string;
}

export function expectRedirectToLogin(res: ApiResponse): void {
  expect(
    [301, 302, 303, 307, 308],
    `expected redirect to /login but got ${res.status}: ${res.text.slice(0, 200)}`,
  ).toContain(res.status);
  const location = res.location ?? "";
  expect(location, `redirect Location should be /login, got ${location}`).toMatch(/\/login(?:\?.*)?$/);
}

export function expectJsonContent(res: ApiResponse, status = 200): any {
  expect(res.status, `expected ${status} JSON but got ${res.status}: ${res.text}`).toBe(status);
  expect(res.headers.get("content-type") ?? "").toMatch(/application\/json/i);
  const body = res.json();
  expect(body, "response must be JSON").toBeTruthy();
  return body;
}
