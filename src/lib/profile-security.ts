import { ApiError } from "./errors";
import { hashPassword, verifyPassword } from "./password";
import type { SqlDatabase } from "./sql";

export const PROFILE_EMAIL_DOMAIN = "digipark.com.au";

const EMAIL_LOCAL_PART_PATTERN = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;
const MAX_EMAIL_LENGTH = 254;
const MAX_LOCAL_PART_LENGTH = 64;

interface StoredAuthRow {
  id?: number;
  email?: unknown;
  password_hash?: unknown;
}

function requirePassword(value: unknown, field: "currentPassword" | "newPassword"): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ApiError(400, `${field} is required`);
  }
  return value;
}

/**
 * Validate and normalise a self-service sign-in email. Only lowercase
 * <local>@digipark.com.au addresses are accepted; the domain is fixed.
 */
export function normalizeProfileEmail(value: unknown): string {
  if (typeof value !== "string") {
    throw new ApiError(400, "Email must be a valid @digipark.com.au address");
  }
  const normalized = value.trim().toLowerCase();
  const suffix = `@${PROFILE_EMAIL_DOMAIN}`;
  if (
    normalized.length === 0 ||
    normalized.length > MAX_EMAIL_LENGTH ||
    !normalized.endsWith(suffix)
  ) {
    throw new ApiError(400, "Email must be a valid @digipark.com.au address");
  }
  const localPart = normalized.slice(0, -suffix.length);
  if (
    localPart.length < 1 ||
    localPart.length > MAX_LOCAL_PART_LENGTH ||
    !EMAIL_LOCAL_PART_PATTERN.test(localPart)
  ) {
    throw new ApiError(400, "Email must be a valid @digipark.com.au address");
  }
  return `${localPart}${suffix}`;
}

/**
 * Change a user's own password after confirming their current password and
 * atomically revoke every active session they hold.
 */
export async function changeProfilePassword(
  db: SqlDatabase,
  userId: number,
  currentPassword: unknown,
  newPassword: unknown,
): Promise<void> {
  const current = requirePassword(currentPassword, "currentPassword");
  const next = requirePassword(newPassword, "newPassword");
  if (next.length < 8) {
    throw new ApiError(400, "New password must be at least 8 characters");
  }

  const row = await db
    .prepare("SELECT id, password_hash FROM users WHERE id = ?")
    .bind(userId)
    .first<StoredAuthRow>();
  if (!row) {
    throw new ApiError(404, "Profile not found");
  }
  if (!verifyPassword(current, String(row.password_hash ?? ""))) {
    throw new ApiError(400, "Current password is incorrect");
  }

  const now = new Date().toISOString();
  const passwordHash = hashPassword(next);
  await db.batch([
    db
      .prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?")
      .bind(passwordHash, now, userId),
    db
      .prepare("UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL")
      .bind(now, userId),
  ]);
}

/**
 * Change a user's own sign-in email after confirming their current password
 * and atomically revoke every active session they hold.
 */
export async function changeProfileEmail(
  db: SqlDatabase,
  userId: number,
  currentPassword: unknown,
  email: unknown,
): Promise<{ email: string }> {
  const current = requirePassword(currentPassword, "currentPassword");
  const normalized = normalizeProfileEmail(email);

  const row = await db
    .prepare("SELECT id, email, password_hash FROM users WHERE id = ?")
    .bind(userId)
    .first<StoredAuthRow>();
  if (!row) {
    throw new ApiError(404, "Profile not found");
  }
  if (!verifyPassword(current, String(row.password_hash ?? ""))) {
    throw new ApiError(400, "Current password is incorrect");
  }
  if (String(row.email ?? "").trim().toLowerCase() === normalized) {
    throw new ApiError(400, "New email must be different from your current email");
  }

  const conflict = await db
    .prepare("SELECT id FROM users WHERE lower(email) = lower(?) AND id != ?")
    .bind(normalized, userId)
    .first<{ id: number }>();
  if (conflict) {
    throw new ApiError(409, "This email is already in use");
  }

  const now = new Date().toISOString();
  await db.batch([
    db
      .prepare("UPDATE users SET email = ?, updated_at = ? WHERE id = ?")
      .bind(normalized, now, userId),
    db
      .prepare("UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL")
      .bind(now, userId),
  ]);
  return { email: normalized };
}
