import { createHash, randomBytes } from "node:crypto";
import { getDb } from "./db";
import { getAuthUserById } from "./store";
import type { RoleValue } from "./validation";

export const SESSION_COOKIE = "harbourline_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export interface SessionUser {
  id: number;
  email: string;
  role: RoleValue;
  active: boolean;
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

export function clearedSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
    expires: new Date(0),
  };
}

function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createSession(userId: number): string {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000).toISOString();
  getDb()
    .prepare(
      "INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, ?, ?, NULL, ?)",
    )
    .run(tokenHash, userId, expiresAt, now.toISOString());
  return token;
}

function sessionExpired(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "number" || typeof value === "bigint") {
    return Number(value) <= Date.now();
  }
  const text = String(value);
  if (/^\d+$/.test(text)) return Number(text) <= Date.now();
  const parsed = Date.parse(text);
  return !Number.isFinite(parsed) || parsed <= Date.now();
}

export function getSessionUser(token: string | null | undefined): SessionUser | null {
  if (!token) return null;
  const tokenHash = hashSessionToken(token);
  const row = getDb()
    .prepare("SELECT user_id, expires_at, revoked_at FROM sessions WHERE token_hash = ?")
    .get(tokenHash) as
    | { user_id: number; expires_at: unknown; revoked_at: unknown }
    | undefined;
  if (!row) return null;
  if (row.revoked_at !== null && row.revoked_at !== undefined && String(row.revoked_at).length > 0) {
    return null;
  }
  if (sessionExpired(row.expires_at)) return null;
  const user = getAuthUserById(Number(row.user_id));
  if (!user || !user.active) return null;
  return { id: user.id, email: user.email, role: user.role, active: user.active };
}

export function revokeSession(token: string | null | undefined): void {
  if (!token) return;
  const tokenHash = hashSessionToken(token);
  getDb()
    .prepare("UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL")
    .run(new Date().toISOString(), tokenHash);
}
