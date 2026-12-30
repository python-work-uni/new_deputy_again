import { getDb } from "./db";
import { ApiError } from "./errors";
import type { SqlStatement } from "./sql";

type Row = Record<string, unknown>;

export interface PayCategory {
  id: number;
  name: string;
  normalRateCents: number;
  sundayRateCents: number;
  publicHolidayRateCents: number;
  assignedEmployeeCount: number;
}

export interface PayCategoryWriteInput {
  name: unknown;
  normalRateCents: unknown;
  sundayRateCents: unknown;
  publicHolidayRateCents: unknown;
}

export interface PayCategoryUpdateInput {
  name?: unknown;
  normalRateCents?: unknown;
  sundayRateCents?: unknown;
  publicHolidayRateCents?: unknown;
}

export interface DeletePayCategoryOptions {
  replacementCategoryId?: unknown;
  unassignEmployees?: unknown;
}

export interface DeletePayCategoryResult {
  ok: true;
  deletedCategoryId: number;
  replacementCategoryId: number | null;
  moved: { employeeCount: number };
}

const NAME_MAX_LENGTH = 120;

function requireName(value: unknown): string {
  if (typeof value !== "string") {
    throw new ApiError(400, "name is required");
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new ApiError(400, "name is required");
  }
  if (trimmed.length > NAME_MAX_LENGTH) {
    throw new ApiError(400, "name is too long");
  }
  return trimmed;
}

function requireRate(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new ApiError(400, `${field} must be a non-negative integer`);
  }
  return value;
}

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function mapPayCategory(row: Row): PayCategory {
  return {
    id: Number(row.id),
    name: String(row.name),
    normalRateCents: Number(row.normal_rate_cents),
    sundayRateCents: Number(row.sunday_rate_cents),
    publicHolidayRateCents: Number(row.public_holiday_rate_cents),
    assignedEmployeeCount: Number(row.assigned_employee_count ?? 0),
  };
}

const CATEGORY_SELECT = `
  SELECT pc.id, pc.name, pc.normal_rate_cents, pc.sunday_rate_cents,
         pc.public_holiday_rate_cents,
         (SELECT COUNT(*) FROM employee_profiles ep WHERE ep.pay_category_id = pc.id)
           AS assigned_employee_count
  FROM pay_categories pc
`;

async function getPayCategoryById(id: number): Promise<PayCategory | null> {
  const db = await getDb();
  const row = await db
    .prepare(`${CATEGORY_SELECT} WHERE pc.id = ?`)
    .bind(id)
    .first<Row>();
  return row ? mapPayCategory(row) : null;
}

async function requirePayCategory(id: number): Promise<PayCategory> {
  const category = await getPayCategoryById(id);
  if (!category) throw new ApiError(404, "Pay category not found");
  return category;
}

async function assertCategoryNameAvailable(name: string, excludeId?: number): Promise<void> {
  const db = await getDb();
  const row =
    excludeId === undefined
      ? await db
          .prepare("SELECT id FROM pay_categories WHERE lower(name) = lower(?) LIMIT 1")
          .bind(name)
          .first<Row>()
      : await db
          .prepare("SELECT id FROM pay_categories WHERE lower(name) = lower(?) AND id != ? LIMIT 1")
          .bind(name, excludeId)
          .first<Row>();
  if (row) throw new ApiError(409, "A pay category with this name already exists");
}

function mapUniqueError(error: unknown): never {
  if (
    error instanceof ApiError ||
    !/unique|constraint/i.test(String((error as Error)?.message ?? ""))
  ) {
    throw error;
  }
  throw new ApiError(409, "A pay category with this name already exists");
}

export async function listPayCategories(): Promise<PayCategory[]> {
  const db = await getDb();
  const rows = await db
    .prepare(`${CATEGORY_SELECT} ORDER BY pc.id ASC`)
    .all<Row>();
  return rows.map(mapPayCategory);
}

export async function createPayCategory(input: PayCategoryWriteInput): Promise<PayCategory> {
  const source = (input ?? {}) as unknown as Record<string, unknown>;
  const name = requireName(source.name);
  const normalRateCents = requireRate(source.normalRateCents, "normalRateCents");
  const sundayRateCents = requireRate(source.sundayRateCents, "sundayRateCents");
  const publicHolidayRateCents = requireRate(
    source.publicHolidayRateCents,
    "publicHolidayRateCents",
  );
  await assertCategoryNameAvailable(name);

  const db = await getDb();
  const now = new Date().toISOString();
  try {
    const result = await db
      .prepare(
        `INSERT INTO pay_categories (
           name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents,
           created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(name, normalRateCents, sundayRateCents, publicHolidayRateCents, now, now)
      .run();
    const created = await getPayCategoryById(Number(result.lastInsertRowid));
    if (!created) throw new ApiError(500, "Could not create pay category");
    return created;
  } catch (error) {
    mapUniqueError(error);
  }
}

export async function updatePayCategory(
  id: number,
  input: PayCategoryUpdateInput,
): Promise<PayCategory> {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new ApiError(400, "Invalid pay category id");
  }
  const existing = await requirePayCategory(id);
  const source = (input ?? {}) as unknown as Record<string, unknown>;

  const name = hasOwn(source, "name") ? requireName(source.name) : existing.name;
  const normalRateCents = hasOwn(source, "normalRateCents")
    ? requireRate(source.normalRateCents, "normalRateCents")
    : existing.normalRateCents;
  const sundayRateCents = hasOwn(source, "sundayRateCents")
    ? requireRate(source.sundayRateCents, "sundayRateCents")
    : existing.sundayRateCents;
  const publicHolidayRateCents = hasOwn(source, "publicHolidayRateCents")
    ? requireRate(source.publicHolidayRateCents, "publicHolidayRateCents")
    : existing.publicHolidayRateCents;

  if (name !== existing.name) {
    await assertCategoryNameAvailable(name, id);
  }

  const db = await getDb();
  const now = new Date().toISOString();
  const statements: SqlStatement[] = [
    db
      .prepare(
        `UPDATE pay_categories
            SET name = ?, normal_rate_cents = ?, sunday_rate_cents = ?,
                public_holiday_rate_cents = ?, updated_at = ?
          WHERE id = ?`,
      )
      .bind(
        name,
        normalRateCents,
        sundayRateCents,
        publicHolidayRateCents,
        now,
        id,
      ),
  ];
  if (normalRateCents !== existing.normalRateCents) {
    statements.push(
      db
        .prepare(
          "UPDATE employee_profiles SET hourly_rate_cents = ? WHERE pay_category_id = ?",
        )
        .bind(normalRateCents, id),
    );
  }
  try {
    await db.batch(statements);
  } catch (error) {
    mapUniqueError(error);
  }
  return requirePayCategory(id);
}

export async function assignPayCategoryEmployees(
  id: number,
  employeeIds: unknown,
): Promise<{ ok: true; payCategory: PayCategory; employeeIds: number[] }> {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new ApiError(400, "Invalid pay category id");
  }
  const category = await requirePayCategory(id);
  if (!Array.isArray(employeeIds)) {
    throw new ApiError(400, "employeeIds must be an array");
  }
  const uniqueIds = new Set<number>();
  for (const rawId of employeeIds) {
    if (typeof rawId !== "number" || !Number.isSafeInteger(rawId) || rawId <= 0) {
      throw new ApiError(400, "employeeIds must contain positive integer staff ids");
    }
    uniqueIds.add(rawId);
  }
  const sortedIds = Array.from(uniqueIds).sort((a, b) => a - b);

  const db = await getDb();
  if (sortedIds.length > 0) {
    const placeholders = sortedIds.map(() => "?").join(",");
    const rows = await db
      .prepare(
        `SELECT u.id
           FROM users u
           JOIN employee_profiles ep ON ep.user_id = u.id
          WHERE u.id IN (${placeholders})`,
      )
      .bind(...sortedIds)
      .all<Row>();
    if (rows.length !== sortedIds.length) {
      throw new ApiError(400, "One or more employee ids are invalid");
    }
  }

  const statements: SqlStatement[] = [];
  if (sortedIds.length > 0) {
    const placeholders = sortedIds.map(() => "?").join(",");
    statements.push(
      db
        .prepare(
          `UPDATE employee_profiles
              SET pay_category_id = ?, hourly_rate_cents = ?
            WHERE user_id IN (${placeholders})`,
        )
        .bind(id, category.normalRateCents, ...sortedIds),
      db
        .prepare(
          `UPDATE employee_profiles
              SET pay_category_id = NULL
            WHERE pay_category_id = ? AND user_id NOT IN (${placeholders})`,
        )
        .bind(id, ...sortedIds),
    );
  } else {
    statements.push(
      db
        .prepare(
          `UPDATE employee_profiles
              SET pay_category_id = NULL
            WHERE pay_category_id = ?`,
        )
        .bind(id),
    );
  }
  await db.batch(statements);

  const updatedCategory = await requirePayCategory(id);
  const membershipRows = await db
    .prepare(
      "SELECT user_id FROM employee_profiles WHERE pay_category_id = ? ORDER BY user_id ASC",
    )
    .bind(id)
    .all<Row>();
  const membership = membershipRows.map((row) => Number(row.user_id));
  return { ok: true, payCategory: updatedCategory, employeeIds: membership };
}

export async function deletePayCategory(
  id: number,
  options: DeletePayCategoryOptions = {},
): Promise<DeletePayCategoryResult> {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new ApiError(400, "Invalid pay category id");
  }
  await requirePayCategory(id);
  const db = await getDb();
  const countRow = await db
    .prepare("SELECT COUNT(*) AS count FROM pay_categories")
    .first<Row>();
  if (Number(countRow?.count ?? 0) <= 1) {
    throw new ApiError(409, "At least one pay category must remain");
  }

  const source = (options ?? {}) as unknown as Record<string, unknown>;
  const hasReplacement = hasOwn(source, "replacementCategoryId") &&
    source.replacementCategoryId !== undefined;
  const unassignRaw = source.unassignEmployees;
  let unassignEmployees = false;
  if (unassignRaw !== undefined) {
    if (typeof unassignRaw !== "boolean") {
      throw new ApiError(400, "unassignEmployees must be true or false");
    }
    unassignEmployees = unassignRaw;
  }
  let replacementCategory: PayCategory | null = null;
  if (hasReplacement) {
    const rawReplacement = source.replacementCategoryId;
    if (
      typeof rawReplacement !== "number" ||
      !Number.isSafeInteger(rawReplacement) ||
      rawReplacement <= 0
    ) {
      throw new ApiError(400, "replacementCategoryId must be a positive integer");
    }
    if (rawReplacement === id) {
      throw new ApiError(400, "Replacement category must be different from the deleted category");
    }
    if (unassignEmployees) {
      throw new ApiError(
        400,
        "Provide either replacementCategoryId or unassignEmployees=true, not both",
      );
    }
    replacementCategory = await getPayCategoryById(rawReplacement);
    if (!replacementCategory) {
      throw new ApiError(404, "Replacement pay category not found");
    }
  }

  const assignedRow = await db
    .prepare("SELECT COUNT(*) AS count FROM employee_profiles WHERE pay_category_id = ?")
    .bind(id)
    .first<Row>();
  const assignedCount = Number(assignedRow?.count ?? 0);
  const inUse = assignedCount > 0;
  if (inUse && !replacementCategory && !unassignEmployees) {
    throw new ApiError(
      409,
      "Pay category is in use; choose a replacement category or leave employees unassigned",
    );
  }

  const statements: SqlStatement[] = [];
  if (inUse && replacementCategory) {
    statements.push(
      db
        .prepare(
          `UPDATE employee_profiles
              SET pay_category_id = ?, hourly_rate_cents = ?
            WHERE pay_category_id = ?`,
        )
        .bind(replacementCategory.id, replacementCategory.normalRateCents, id),
    );
  } else if (inUse && unassignEmployees) {
    statements.push(
      db
        .prepare(
          `UPDATE employee_profiles
              SET pay_category_id = NULL
            WHERE pay_category_id = ?`,
        )
        .bind(id),
    );
  }
  statements.push(db.prepare("DELETE FROM pay_categories WHERE id = ?").bind(id));
  await db.batch(statements);

  return {
    ok: true,
    deletedCategoryId: id,
    replacementCategoryId:
      inUse && replacementCategory ? replacementCategory.id : null,
    moved: { employeeCount: inUse ? assignedCount : 0 },
  };
}
