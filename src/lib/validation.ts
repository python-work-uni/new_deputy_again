import { ApiError } from "./errors";

export const EMPLOYMENT_TYPES = ["full-time", "part-time", "casual"] as const;
export type EmploymentTypeValue = (typeof EMPLOYMENT_TYPES)[number];

export const ROLES = ["manager", "employee"] as const;
export type RoleValue = (typeof ROLES)[number];

export const WEEKDAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;
export type WeekStartValue = (typeof WEEKDAYS)[number];

export function hasOwn(obj: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

export function rejectUnknownKeys(body: Record<string, unknown>, allowed: readonly string[]): void {
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) {
      throw new ApiError(400, `Unexpected field: ${key}`);
    }
  }
}

export function expectString(
  value: unknown,
  field: string,
  opts: { trim?: boolean; allowEmpty?: boolean; maxLength?: number } = {},
): string {
  if (typeof value !== "string") {
    throw new ApiError(400, `${field} is required`);
  }
  const result = opts.trim === false ? value : value.trim();
  if (!opts.allowEmpty && result.trim().length === 0) {
    throw new ApiError(400, `${field} is required`);
  }
  if (opts.maxLength !== undefined && result.length > opts.maxLength) {
    throw new ApiError(400, `${field} is too long`);
  }
  return opts.trim === false ? result : result.trim();
}

export function expectOptionalString(
  value: unknown,
  field: string,
  opts: { maxLength?: number; allowEmpty?: boolean } = {},
): string {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") {
    throw new ApiError(400, `${field} must be a string`);
  }
  const trimmed = value.trim();
  if (!opts.allowEmpty && value.length > 0 && trimmed.length === 0) {
    throw new ApiError(400, `${field} is invalid`);
  }
  if (opts.maxLength !== undefined && trimmed.length > opts.maxLength) {
    throw new ApiError(400, `${field} is too long`);
  }
  return trimmed;
}

export function expectInteger(
  value: unknown,
  field: string,
  opts: { min?: number; max?: number } = {},
): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new ApiError(400, `${field} must be an integer`);
  }
  if (opts.min !== undefined && value < opts.min) {
    throw new ApiError(400, `${field} must be at least ${opts.min}`);
  }
  if (opts.max !== undefined && value > opts.max) {
    throw new ApiError(400, `${field} must be at most ${opts.max}`);
  }
  return value;
}

export function expectBoolean(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") {
    throw new ApiError(400, `${field} must be a boolean`);
  }
  return value;
}

export function expectEnum<T extends string>(
  value: unknown,
  field: string,
  allowed: readonly T[],
): T {
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw new ApiError(400, `${field} is invalid`);
  }
  return value as T;
}

export function expectEmail(value: unknown, field = "email"): string {
  const email = expectString(value, field, { maxLength: 254 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, "A valid email address is required");
  }
  return email;
}

export function expectDateString(value: unknown, field: string): string {
  const text = expectString(value, field, { maxLength: 10 });
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) throw new ApiError(400, `${field} must be a valid date (YYYY-MM-DD)`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    year < 1900 ||
    year > 2200 ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new ApiError(400, `${field} must be a valid date (YYYY-MM-DD)`);
  }
  return text;
}

export function expectHexColour(value: unknown, field = "colour"): string {
  if (typeof value !== "string" || !/^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    throw new ApiError(400, `${field} must be a 6-digit hex colour such as #1f77bc`);
  }
  return value.trim().toLowerCase();
}

export function expectTimezone(value: unknown): string {
  const timezone = expectString(value, "timezone", { maxLength: 100 });
  try {
    new Intl.DateTimeFormat("en-AU", { timeZone: timezone }).format(new Date());
  } catch {
    throw new ApiError(400, "timezone must be a valid IANA timezone");
  }
  return timezone;
}

export function expectCurrency(value: unknown): string {
  const currency = expectString(value, "currency", { maxLength: 3 });
  if (!/^[A-Za-z]{3}$/.test(currency)) {
    throw new ApiError(400, "currency must be a 3-letter code such as AUD");
  }
  return currency.toUpperCase();
}

export function expectWeekStart(value: unknown): WeekStartValue {
  if (typeof value !== "string") {
    throw new ApiError(400, "weekStart must be a weekday");
  }
  const lowered = value.trim().toLowerCase();
  if (!(WEEKDAYS as readonly string[]).includes(lowered)) {
    throw new ApiError(400, "weekStart must be one of monday..sunday");
  }
  return lowered as WeekStartValue;
}

export function parseIdParam(raw: string, field = "id"): number {
  if (!/^[1-9]\d*$/.test(raw)) {
    throw new ApiError(400, `Invalid ${field}`);
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value)) {
    throw new ApiError(400, `Invalid ${field}`);
  }
  return value;
}

export function parseOptionalQueryInt(raw: string | null, field: string): number | undefined {
  if (raw === null || raw.trim() === "") return undefined;
  if (!/^[1-9]\d*$/.test(raw.trim())) {
    throw new ApiError(400, `Invalid ${field}`);
  }
  const value = Number(raw.trim());
  if (!Number.isSafeInteger(value)) throw new ApiError(400, `Invalid ${field}`);
  return value;
}
