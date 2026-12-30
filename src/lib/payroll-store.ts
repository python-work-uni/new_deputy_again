import { getDb } from "./db";
import { ApiError } from "./errors";
import {
  calculatePayslip,
  getPeriodDays,
  roundHalfUpRatio,
  type DayType,
  type PayCategoryRates,
  type PayrollSettings,
  type PayslipDay,
  type TaxBracket,
} from "./payroll";
import { DEFAULT_TIMEZONE } from "./rostering";
import type { SqlDatabase, SqlStatement } from "./sql";

type Row = Record<string, unknown>;

export const PAYG_DISCLAIMER = "PAYG withholding estimate only — not ATO-certified.";

export interface PayrollSettingsRecord {
  superRateBps: number;
  overtimeThresholdMinutes: number;
  overtimeMultiplierBps: number;
  weekdayMultiplierBps: number;
  saturdayMultiplierBps: number;
  sundayMultiplierBps: number;
  publicHolidayMultiplierBps: number;
  updatedAt: string;
}

export interface TaxBracketRecord {
  lowerBoundCents: number;
  upperBoundCents: number | null;
  baseTaxCents: number;
  rateBps: number;
}

export interface TaxRulesRecord {
  taxYear: string;
  medicareLevyBps: number;
  brackets: TaxBracketRecord[];
  disclaimer: string;
}

export interface HolidayRecord {
  id: number;
  date: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdjustmentRecord {
  id: number;
  payRunId: number;
  employeeId: number;
  type: "allowance" | "deduction";
  label: string;
  amountCents: number;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeAdjustmentPreview {
  id: number;
  employeeId: number;
  type: "allowance" | "deduction";
  label: string;
  amountCents: number;
}

export interface PayRunEmployee {
  employeeId: number;
  employeeName: string;
  email: string;
  hourlyRateCents: number;
  ordinaryMinutes: number;
  overtimeMinutes: number;
  ordinaryPayCents: number;
  overtimePayCents: number;
  allowancesCents: number;
  deductionsCents: number;
  grossCents: number;
  taxableGrossCents: number;
  superCents: number;
  paygCents: number;
  netCents: number;
  days: PayslipDay[];
  adjustments: EmployeeAdjustmentPreview[];
  timesheetEntryIds: number[];
  payslipId: number | null;
}

export interface PayRunTotals {
  employeeCount: number;
  ordinaryMinutes: number;
  overtimeMinutes: number;
  ordinaryPayCents: number;
  overtimePayCents: number;
  allowancesCents: number;
  deductionsCents: number;
  grossCents: number;
  taxableGrossCents: number;
  superCents: number;
  paygCents: number;
  netCents: number;
}

export interface PayRunDetail {
  id: number;
  periodStart: string;
  periodEnd: string;
  status: "draft" | "finalised";
  runNumber: number | null;
  periodDays: number;
  createdBy: number;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  finalisedBy: number | null;
  finalisedByName: string | null;
  finalisedAt: string | null;
  totals: PayRunTotals;
  employees: PayRunEmployee[];
}

export interface PayRunSummary {
  id: number;
  periodStart: string;
  periodEnd: string;
  status: "draft" | "finalised";
  runNumber: number | null;
  periodDays: number;
  createdBy: number;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  finalisedAt: string | null;
  totals: PayRunTotals;
}

export interface PayslipSummaryRecord {
  id: number;
  payRunId: number;
  runNumber: number;
  employeeId: number;
  employeeName: string;
  payPeriodStart: string;
  payPeriodEnd: string;
  ordinaryMinutes: number;
  overtimeMinutes: number;
  grossCents: number;
  superCents: number;
  paygCents: number;
  deductionsCents: number;
  netCents: number;
  createdAt: string;
}

export interface PayslipLineRecord {
  id: number;
  lineOrder: number;
  lineType: "ordinary" | "overtime" | "allowance" | "deduction" | "super" | "payg";
  description: string;
  workDate: string | null;
  dayType: string | null;
  minutes: number | null;
  hourlyRateCents: number | null;
  dayMultiplierBps: number | null;
  overtimeMultiplierBps: number | null;
  amountCents: number;
}

export interface PayslipAdjustmentRecord {
  type: "allowance" | "deduction";
  label: string;
  amountCents: number;
}

export interface PayslipDetailRecord {
  id: number;
  payRunId: number;
  runNumber: number;
  employeeId: number;
  employeeName: string;
  email: string;
  payPeriodStart: string;
  payPeriodEnd: string;
  periodDays: number;
  hourlyRateCents: number;
  ordinaryMinutes: number;
  overtimeMinutes: number;
  ordinaryPayCents: number;
  overtimePayCents: number;
  allowancesCents: number;
  deductionsCents: number;
  grossCents: number;
  taxableGrossCents: number;
  superCents: number;
  paygCents: number;
  netCents: number;
  days: PayslipDay[];
  lines: PayslipLineRecord[];
  adjustments: PayslipAdjustmentRecord[];
  createdAt: string;
}

function optionalNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  return Number(value);
}

function optionalText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return String(value);
}

function fullName(first: unknown, last: unknown, email: unknown, fallback: string): string {
  if (first !== null && first !== undefined && last !== null && last !== undefined) {
    const name = `${String(first).trim()} ${String(last).trim()}`.trim();
    if (name.length > 0) return name;
  }
  if (email !== null && email !== undefined && String(email).trim().length > 0) {
    return String(email).trim();
  }
  return fallback;
}

async function getBusinessTimezone(db: SqlDatabase): Promise<string> {
  const row = await db.prepare("SELECT timezone FROM business WHERE id = 1").first<Row>();
  const timezone = row ? String(row.timezone ?? "").trim() : "";
  return timezone || DEFAULT_TIMEZONE;
}

async function rawSettingsRow(db: SqlDatabase): Promise<Row> {
  const row = await db.prepare("SELECT * FROM payroll_settings WHERE id = 1").first<Row>();
  if (!row) {
    return {
      id: 1,
      super_rate_bps: 1200,
      overtime_threshold_minutes: 480,
      overtime_multiplier_bps: 15000,
      weekday_multiplier_bps: 10000,
      saturday_multiplier_bps: 12500,
      sunday_multiplier_bps: 15000,
      public_holiday_multiplier_bps: 25000,
      medicare_levy_bps: 200,
      updated_at: new Date().toISOString(),
    };
  }
  return row;
}

function mapSettingsRow(row: Row): PayrollSettingsRecord {
  return {
    superRateBps: Number(row.super_rate_bps),
    overtimeThresholdMinutes: Number(row.overtime_threshold_minutes),
    overtimeMultiplierBps: Number(row.overtime_multiplier_bps),
    weekdayMultiplierBps: Number(row.weekday_multiplier_bps),
    saturdayMultiplierBps: Number(row.saturday_multiplier_bps),
    sundayMultiplierBps: Number(row.sunday_multiplier_bps),
    publicHolidayMultiplierBps: Number(row.public_holiday_multiplier_bps),
    updatedAt: String(row.updated_at),
  };
}

export async function getPayrollSettingsRecord(): Promise<PayrollSettingsRecord> {
  const db = await getDb();
  return mapSettingsRow(await rawSettingsRow(db));
}

function pureSettingsFromRow(row: Row): PayrollSettings {
  return {
    superRateBps: Number(row.super_rate_bps),
    overtimeThresholdMinutes: Number(row.overtime_threshold_minutes),
    overtimeMultiplierBps: Number(row.overtime_multiplier_bps),
    weekdayMultiplierBps: Number(row.weekday_multiplier_bps),
    saturdayMultiplierBps: Number(row.saturday_multiplier_bps),
    sundayMultiplierBps: Number(row.sunday_multiplier_bps),
    publicHolidayMultiplierBps: Number(row.public_holiday_multiplier_bps),
    medicareLevyBps: Number(row.medicare_levy_bps),
  };
}

export async function updatePayrollSettingsRecord(
  input: Partial<Omit<PayrollSettingsRecord, "updatedAt">>,
): Promise<PayrollSettingsRecord> {
  const db = await getDb();
  const current = mapSettingsRow(await rawSettingsRow(db));
  const next: Omit<PayrollSettingsRecord, "updatedAt"> = {
    superRateBps: input.superRateBps ?? current.superRateBps,
    overtimeThresholdMinutes:
      input.overtimeThresholdMinutes ?? current.overtimeThresholdMinutes,
    overtimeMultiplierBps: input.overtimeMultiplierBps ?? current.overtimeMultiplierBps,
    weekdayMultiplierBps: input.weekdayMultiplierBps ?? current.weekdayMultiplierBps,
    saturdayMultiplierBps: input.saturdayMultiplierBps ?? current.saturdayMultiplierBps,
    sundayMultiplierBps: input.sundayMultiplierBps ?? current.sundayMultiplierBps,
    publicHolidayMultiplierBps:
      input.publicHolidayMultiplierBps ?? current.publicHolidayMultiplierBps,
  };
  const now = new Date().toISOString();
  await db
    .prepare(
      `UPDATE payroll_settings SET
         super_rate_bps = ?, overtime_threshold_minutes = ?, overtime_multiplier_bps = ?,
         weekday_multiplier_bps = ?, saturday_multiplier_bps = ?, sunday_multiplier_bps = ?,
         public_holiday_multiplier_bps = ?, updated_at = ?
       WHERE id = 1`,
    )
    .bind(
      next.superRateBps,
      next.overtimeThresholdMinutes,
      next.overtimeMultiplierBps,
      next.weekdayMultiplierBps,
      next.saturdayMultiplierBps,
      next.sundayMultiplierBps,
      next.publicHolidayMultiplierBps,
      now,
    )
    .run();
  return getPayrollSettingsRecord();
}

async function readTaxRules(db: SqlDatabase): Promise<TaxRulesRecord> {
  const settings = await rawSettingsRow(db);
  const yearRow = await db
    .prepare("SELECT tax_year FROM tax_brackets ORDER BY tax_year DESC LIMIT 1")
    .first<Row>();
  const taxYear = yearRow ? String(yearRow.tax_year) : "2025-26";
  const rows = await db
    .prepare(
      `SELECT lower_bound_cents, upper_bound_cents, base_tax_cents, rate_bps
       FROM tax_brackets WHERE tax_year = ? ORDER BY lower_bound_cents ASC`,
    )
    .bind(taxYear)
    .all<Row>();
  const brackets: TaxBracketRecord[] = rows.map((row) => ({
    lowerBoundCents: Number(row.lower_bound_cents),
    upperBoundCents: optionalNumber(row.upper_bound_cents),
    baseTaxCents: Number(row.base_tax_cents),
    rateBps: Number(row.rate_bps),
  }));
  return {
    taxYear,
    medicareLevyBps: Number(settings.medicare_levy_bps),
    brackets,
    disclaimer: PAYG_DISCLAIMER,
  };
}

export async function getTaxRulesRecord(): Promise<TaxRulesRecord> {
  return readTaxRules(await getDb());
}

function pureBrackets(rules: TaxRulesRecord): TaxBracket[] {
  return rules.brackets.map((bracket) => ({ taxYear: rules.taxYear, ...bracket }));
}

function mapHolidayRow(row: Row): HolidayRecord {
  return {
    id: Number(row.id),
    date: String(row.date),
    name: String(row.name),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function listPublicHolidays(dbArg?: SqlDatabase): Promise<HolidayRecord[]> {
  const db = dbArg ?? (await getDb());
  const rows = await db
    .prepare(
      "SELECT id, date, name, created_at, updated_at FROM public_holidays ORDER BY date ASC, id ASC",
    )
    .all<Row>();
  return rows.map(mapHolidayRow);
}

async function listPublicHolidayDates(db: SqlDatabase): Promise<string[]> {
  const rows = await db
    .prepare("SELECT date FROM public_holidays ORDER BY date ASC, id ASC")
    .all<Row>();
  return rows.map((row) => String(row.date));
}

async function getPublicHolidayRow(db: SqlDatabase, id: number): Promise<Row | null> {
  return db
    .prepare("SELECT id, date, name, created_at, updated_at FROM public_holidays WHERE id = ?")
    .bind(id)
    .first<Row>();
}

export async function createPublicHoliday(input: {
  date: string;
  name: string;
}): Promise<HolidayRecord> {
  const db = await getDb();
  const now = new Date().toISOString();
  try {
    const result = await db
      .prepare("INSERT INTO public_holidays (date, name, created_at, updated_at) VALUES (?, ?, ?, ?)")
      .bind(input.date, input.name, now, now)
      .run();
    const row = await getPublicHolidayRow(db, Number(result.lastInsertRowid));
    if (!row) throw new ApiError(500, "Could not create public holiday");
    return mapHolidayRow(row);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (/unique|constraint/i.test(String((error as Error)?.message ?? ""))) {
      throw new ApiError(409, "A public holiday already exists for this date");
    }
    throw error;
  }
}

export async function updatePublicHoliday(
  id: number,
  input: { date?: string; name?: string },
): Promise<HolidayRecord> {
  const db = await getDb();
  const existing = await getPublicHolidayRow(db, id);
  if (!existing) throw new ApiError(404, "Public holiday not found");
  const date = input.date ?? String(existing.date);
  const name = input.name ?? String(existing.name);
  const now = new Date().toISOString();
  try {
    await db
      .prepare("UPDATE public_holidays SET date = ?, name = ?, updated_at = ? WHERE id = ?")
      .bind(date, name, now, id)
      .run();
  } catch (error) {
    if (/unique|constraint/i.test(String((error as Error)?.message ?? ""))) {
      throw new ApiError(409, "A public holiday already exists for this date");
    }
    throw error;
  }
  const row = await getPublicHolidayRow(db, id);
  if (!row) throw new ApiError(404, "Public holiday not found");
  return mapHolidayRow(row);
}

export async function deletePublicHoliday(id: number): Promise<{ deleted: true; id: number }> {
  const db = await getDb();
  const existing = await getPublicHolidayRow(db, id);
  if (!existing) throw new ApiError(404, "Public holiday not found");
  await db.prepare("DELETE FROM public_holidays WHERE id = ?").bind(id).run();
  return { deleted: true, id };
}

function mapAdjustmentRow(row: Row): AdjustmentRecord {
  return {
    id: Number(row.id),
    payRunId: Number(row.pay_run_id),
    employeeId: Number(row.employee_id),
    type: String(row.type) as "allowance" | "deduction",
    label: String(row.label),
    amountCents: Number(row.amount_cents),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

async function getPayRunRow(db: SqlDatabase, id: number): Promise<Row | null> {
  return db.prepare("SELECT * FROM pay_runs WHERE id = ?").bind(id).first<Row>();
}

async function getUserDisplayName(
  db: SqlDatabase,
  userId: number | null,
): Promise<string | null> {
  if (userId === null) return null;
  const row = await db
    .prepare(
      `SELECT u.id, u.email, ep.first_name, ep.last_name
       FROM users u LEFT JOIN employee_profiles ep ON ep.user_id = u.id
       WHERE u.id = ?`,
    )
    .bind(userId)
    .first<Row>();
  if (!row) return null;
  return fullName(row.first_name, row.last_name, row.email, `User ${userId}`);
}

function daysForDayType(dayType: DayType, settings: PayrollSettings): number {
  switch (dayType) {
    case "public_holiday":
      return settings.publicHolidayMultiplierBps;
    case "saturday":
      return settings.saturdayMultiplierBps;
    case "sunday":
      return settings.sundayMultiplierBps;
    default:
      return settings.weekdayMultiplierBps;
  }
}

function dayTypeLabel(dayType: string): string {
  switch (dayType) {
    case "public_holiday":
      return "Public holiday";
    case "saturday":
      return "Saturday";
    case "sunday":
      return "Sunday";
    default:
      return "Weekday";
  }
}

function categoryRatesFromRow(row: Row): PayCategoryRates | null {
  if (row.pay_category_id === null || row.pay_category_id === undefined) return null;
  if (
    row.normal_rate_cents === null ||
    row.normal_rate_cents === undefined ||
    row.sunday_rate_cents === null ||
    row.sunday_rate_cents === undefined ||
    row.public_holiday_rate_cents === null ||
    row.public_holiday_rate_cents === undefined
  ) {
    return null;
  }
  return {
    normalRateCents: Number(row.normal_rate_cents),
    sundayRateCents: Number(row.sunday_rate_cents),
    publicHolidayRateCents: Number(row.public_holiday_rate_cents),
  };
}

function effectiveCategoryDayRate(
  rates: PayCategoryRates,
  dayType: DayType,
): number {
  if (dayType === "public_holiday") return rates.publicHolidayRateCents;
  if (dayType === "sunday") return rates.sundayRateCents;
  return rates.normalRateCents;
}

function emptyTotals(): PayRunTotals {
  return {
    employeeCount: 0,
    ordinaryMinutes: 0,
    overtimeMinutes: 0,
    ordinaryPayCents: 0,
    overtimePayCents: 0,
    allowancesCents: 0,
    deductionsCents: 0,
    grossCents: 0,
    taxableGrossCents: 0,
    superCents: 0,
    paygCents: 0,
    netCents: 0,
  };
}

function sumTotals(employees: PayRunEmployee[]): PayRunTotals {
  const totals = emptyTotals();
  totals.employeeCount = employees.length;
  for (const employee of employees) {
    totals.ordinaryMinutes += employee.ordinaryMinutes;
    totals.overtimeMinutes += employee.overtimeMinutes;
    totals.ordinaryPayCents += employee.ordinaryPayCents;
    totals.overtimePayCents += employee.overtimePayCents;
    totals.allowancesCents += employee.allowancesCents;
    totals.deductionsCents += employee.deductionsCents;
    totals.grossCents += employee.grossCents;
    totals.taxableGrossCents += employee.taxableGrossCents;
    totals.superCents += employee.superCents;
    totals.paygCents += employee.paygCents;
    totals.netCents += employee.netCents;
  }
  return totals;
}

interface DraftPreview {
  totals: PayRunTotals;
  employees: PayRunEmployee[];
}

async function buildDraftPreview(db: SqlDatabase, runRow: Row): Promise<DraftPreview> {
  const runId = Number(runRow.id);
  const periodStart = String(runRow.period_start);
  const periodEnd = String(runRow.period_end);
  const timezone = await getBusinessTimezone(db);
  const settings = pureSettingsFromRow(await rawSettingsRow(db));
  const rules = await readTaxRules(db);
  const taxBrackets = pureBrackets(rules);
  const holidayDates = await listPublicHolidayDates(db);

  const adjustmentRows = await db
    .prepare(
      `SELECT id, pay_run_id, employee_id, type, label, amount_cents, created_by,
              created_at, updated_at
       FROM pay_run_adjustments WHERE pay_run_id = ? ORDER BY id ASC`,
    )
    .bind(runId)
    .all<Row>();

  const entryRows = await db
    .prepare(
      `SELECT te.id, te.employee_id, te.started_at, te.ended_at, te.break_minutes,
              u.email, ep.first_name, ep.last_name, ep.hourly_rate_cents,
              ep.pay_category_id, pc.normal_rate_cents, pc.sunday_rate_cents,
              pc.public_holiday_rate_cents
       FROM timesheet_entries te
       JOIN users u ON u.id = te.employee_id
       JOIN employee_profiles ep ON ep.user_id = te.employee_id
       LEFT JOIN pay_categories pc ON pc.id = ep.pay_category_id
       WHERE te.status = 'approved'
         AND te.work_date >= ? AND te.work_date <= ?
         AND te.pay_run_id IS NULL
         AND u.active = 1
       ORDER BY te.employee_id ASC, te.id ASC`,
    )
    .bind(periodStart, periodEnd)
    .all<Row>();

  interface EmployeeInfo {
    employeeId: number;
    email: string;
    firstName: string;
    lastName: string;
    hourlyRateCents: number;
    categoryRates: PayCategoryRates | null;
  }
  const infoById = new Map<number, EmployeeInfo>();
  const entriesByEmployee = new Map<
    number,
    Array<{ id: number; startedAt: string; endedAt: string; breakMinutes: number }>
  >();
  for (const row of entryRows) {
    const startedAt = optionalText(row.started_at);
    const endedAt = optionalText(row.ended_at);
    if (!startedAt || !endedAt) continue;
    if (!Number.isFinite(Date.parse(startedAt)) || !Number.isFinite(Date.parse(endedAt))) continue;
    const employeeId = Number(row.employee_id);
    if (!infoById.has(employeeId)) {
      const categoryRates = categoryRatesFromRow(row);
      infoById.set(employeeId, {
        employeeId,
        email: String(row.email ?? ""),
        firstName: row.first_name === null ? "" : String(row.first_name),
        lastName: row.last_name === null ? "" : String(row.last_name),
        hourlyRateCents: categoryRates
          ? categoryRates.normalRateCents
          : Number(row.hourly_rate_cents ?? 0),
        categoryRates,
      });
    }
    const list = entriesByEmployee.get(employeeId) ?? [];
    list.push({
      id: Number(row.id),
      startedAt,
      endedAt,
      breakMinutes: Number(row.break_minutes ?? 0),
    });
    entriesByEmployee.set(employeeId, list);
  }

  const adjustmentsByEmployee = new Map<number, Row[]>();
  for (const row of adjustmentRows) {
    const employeeId = Number(row.employee_id);
    const list = adjustmentsByEmployee.get(employeeId) ?? [];
    list.push(row);
    adjustmentsByEmployee.set(employeeId, list);
  }

  const employeeIds = new Set<number>([
    ...entriesByEmployee.keys(),
    ...adjustmentsByEmployee.keys(),
  ]);
  for (const employeeId of Array.from(employeeIds)) {
    if (infoById.has(employeeId)) continue;
    if (!entriesByEmployee.has(employeeId)) {
      const row = await db
        .prepare(
          `SELECT u.id AS employee_id, u.email, ep.first_name, ep.last_name, ep.hourly_rate_cents,
                  ep.pay_category_id, pc.normal_rate_cents, pc.sunday_rate_cents,
                  pc.public_holiday_rate_cents
           FROM users u
           JOIN employee_profiles ep ON ep.user_id = u.id
           LEFT JOIN pay_categories pc ON pc.id = ep.pay_category_id
           WHERE u.id = ? AND u.active = 1`,
        )
        .bind(employeeId)
        .first<Row>();
      if (!row) {
        // Inactive or profile-less adjustment recipients are excluded from drafts.
        adjustmentsByEmployee.delete(employeeId);
        employeeIds.delete(employeeId);
        continue;
      }
      const categoryRates = categoryRatesFromRow(row);
      infoById.set(employeeId, {
        employeeId,
        email: String(row.email ?? ""),
        firstName: row.first_name === null ? "" : String(row.first_name),
        lastName: row.last_name === null ? "" : String(row.last_name),
        hourlyRateCents: categoryRates
          ? categoryRates.normalRateCents
          : Number(row.hourly_rate_cents ?? 0),
        categoryRates,
      });
    }
  }

  const employees: PayRunEmployee[] = Array.from(employeeIds)
    .filter((employeeId) => Boolean(infoById.get(employeeId)))
    .sort((a, b) => a - b)
    .map((employeeId) => {
      const info = infoById.get(employeeId)!;
      const employeeEntries = entriesByEmployee.get(employeeId) ?? [];
      const employeeAdjustmentRows = adjustmentsByEmployee.get(employeeId) ?? [];
      const adjustments: EmployeeAdjustmentPreview[] = employeeAdjustmentRows.map((row) => ({
        id: Number(row.id),
        employeeId: Number(row.employee_id),
        type: String(row.type) as "allowance" | "deduction",
        label: String(row.label),
        amountCents: Number(row.amount_cents),
      }));
      const calculation = calculatePayslip({
        hourlyRateCents: info.hourlyRateCents,
        periodStart,
        periodEnd,
        entries: employeeEntries.map((entry) => ({
          id: entry.id,
          startedAt: entry.startedAt,
          endedAt: entry.endedAt,
          breakMinutes: entry.breakMinutes,
        })),
        adjustments: adjustments.map((item) => ({
          type: item.type,
          label: item.label,
          amountCents: item.amountCents,
        })),
        settings,
        publicHolidays: holidayDates,
        taxBrackets,
        timezone,
        categoryRates: info.categoryRates,
      });
      return {
        employeeId,
        employeeName: fullName(info.firstName, info.lastName, info.email, `Employee ${employeeId}`),
        email: info.email,
        hourlyRateCents: info.hourlyRateCents,
        ordinaryMinutes: calculation.ordinaryMinutes,
        overtimeMinutes: calculation.overtimeMinutes,
        ordinaryPayCents: calculation.ordinaryPayCents,
        overtimePayCents: calculation.overtimePayCents,
        allowancesCents: calculation.allowancesCents,
        deductionsCents: calculation.deductionsCents,
        grossCents: calculation.grossCents,
        taxableGrossCents: calculation.taxableGrossCents,
        superCents: calculation.superCents,
        paygCents: calculation.paygCents,
        netCents: calculation.netCents,
        days: calculation.days,
        adjustments,
        timesheetEntryIds: employeeEntries
          .map((entry) => entry.id)
          .sort((a, b) => a - b),
        payslipId: null,
      };
    });

  return { totals: sumTotals(employees), employees };
}

function parseTotalsSnapshot(row: Row): { totals: PayRunTotals; employees: PayRunEmployee[] } {
  const raw = row.totals_snapshot;
  if (raw === null || raw === undefined || String(raw).trim().length === 0) {
    return { totals: emptyTotals(), employees: [] };
  }
  try {
    const parsed = JSON.parse(String(raw)) as Record<string, unknown>;
    const sourceTotals =
      parsed.totals && typeof parsed.totals === "object"
        ? (parsed.totals as Record<string, unknown>)
        : parsed;
    const totals = emptyTotals();
    totals.employeeCount = Number(sourceTotals.employeeCount ?? 0);
    totals.ordinaryMinutes = Number(sourceTotals.ordinaryMinutes ?? 0);
    totals.overtimeMinutes = Number(sourceTotals.overtimeMinutes ?? 0);
    totals.ordinaryPayCents = Number(sourceTotals.ordinaryPayCents ?? 0);
    totals.overtimePayCents = Number(sourceTotals.overtimePayCents ?? 0);
    totals.allowancesCents = Number(sourceTotals.allowancesCents ?? 0);
    totals.deductionsCents = Number(sourceTotals.deductionsCents ?? 0);
    totals.grossCents = Number(sourceTotals.grossCents ?? 0);
    totals.taxableGrossCents = Number(sourceTotals.taxableGrossCents ?? 0);
    totals.superCents = Number(sourceTotals.superCents ?? 0);
    totals.paygCents = Number(sourceTotals.paygCents ?? 0);
    totals.netCents = Number(sourceTotals.netCents ?? 0);
    const employees = Array.isArray(parsed.employees)
      ? (parsed.employees as PayRunEmployee[])
      : [];
    return { totals, employees };
  } catch {
    return { totals: emptyTotals(), employees: [] };
  }
}

export async function getPayRunDetail(id: number): Promise<PayRunDetail | null> {
  const db = await getDb();
  const row = await getPayRunRow(db, id);
  if (!row) return null;
  const status = String(row.status) === "finalised" ? "finalised" : "draft";
  const createdBy = Number(row.created_by);
  const finalisedBy = optionalNumber(row.finalised_by);
  let totals: PayRunTotals;
  let employees: PayRunEmployee[];
  if (status === "finalised") {
    const snapshot = parseTotalsSnapshot(row);
    totals = snapshot.totals;
    employees = snapshot.employees;
  } else {
    const preview = await buildDraftPreview(db, row);
    totals = preview.totals;
    employees = preview.employees;
  }
  return {
    id: Number(row.id),
    periodStart: String(row.period_start),
    periodEnd: String(row.period_end),
    status,
    runNumber: optionalNumber(row.run_number),
    periodDays: Number(row.period_days),
    createdBy,
    createdByName: (await getUserDisplayName(db, createdBy)) ?? `User ${createdBy}`,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    finalisedBy,
    finalisedByName:
      finalisedBy === null
        ? null
        : (await getUserDisplayName(db, finalisedBy)) ?? `User ${finalisedBy}`,
    finalisedAt: optionalText(row.finalised_at),
    totals,
    employees,
  };
}

export async function listPayRuns(): Promise<PayRunSummary[]> {
  const db = await getDb();
  const rows = await db
    .prepare("SELECT * FROM pay_runs ORDER BY created_at DESC, id DESC")
    .all<Row>();
  const summaries: PayRunSummary[] = [];
  for (const row of rows) {
    const status = String(row.status) === "finalised" ? "finalised" : "draft";
    const totals =
      status === "finalised"
        ? parseTotalsSnapshot(row).totals
        : (await buildDraftPreview(db, row)).totals;
    const createdBy = Number(row.created_by);
    summaries.push({
      id: Number(row.id),
      periodStart: String(row.period_start),
      periodEnd: String(row.period_end),
      status,
      runNumber: optionalNumber(row.run_number),
      periodDays: Number(row.period_days),
      createdBy,
      createdByName: (await getUserDisplayName(db, createdBy)) ?? `User ${createdBy}`,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      finalisedAt: optionalText(row.finalised_at),
      totals,
    });
  }
  return summaries;
}

export async function createPayRunDraft(input: {
  periodStart: string;
  periodEnd: string;
  createdBy: number;
}): Promise<PayRunDetail> {
  const periodDays = getPeriodDays(input.periodStart, input.periodEnd);
  if (periodDays <= 0) throw new ApiError(400, "periodEnd must be on or after periodStart");
  if (periodDays > 366) throw new ApiError(400, "Pay run period must be 366 days or fewer");
  const db = await getDb();
  const now = new Date().toISOString();
  const result = await db
    .prepare(
      `INSERT INTO pay_runs (
         period_start, period_end, status, run_number, period_days,
         created_by, created_at, updated_at
       ) VALUES (?, ?, 'draft', NULL, ?, ?, ?, ?)`,
    )
    .bind(input.periodStart, input.periodEnd, periodDays, input.createdBy, now, now)
    .run();
  return (await getPayRunDetail(Number(result.lastInsertRowid)))!;
}

async function requireDraftRunRow(db: SqlDatabase, runId: number): Promise<Row> {
  const row = await getPayRunRow(db, runId);
  if (!row) throw new ApiError(404, "Pay run not found");
  if (String(row.status) !== "draft") {
    throw new ApiError(409, "Finalised pay runs are immutable");
  }
  return row;
}

export async function getPayRunDraftStatus(
  runId: number,
): Promise<"draft" | "finalised" | null> {
  const db = await getDb();
  const row = await getPayRunRow(db, runId);
  if (!row) return null;
  return String(row.status) === "finalised" ? "finalised" : "draft";
}

export async function deleteDraftPayRun(
  runId: number,
): Promise<{ deleted: true; id: number }> {
  const db = await getDb();
  await requireDraftRunRow(db, runId);
  await db.batch([db.prepare("DELETE FROM pay_runs WHERE id = ?").bind(runId)]);
  return { deleted: true, id: runId };
}

export async function recalculatePayRun(runId: number): Promise<PayRunDetail> {
  const db = await getDb();
  await requireDraftRunRow(db, runId);
  return (await getPayRunDetail(runId))!;
}

async function requireActiveEmployeeProfile(
  db: SqlDatabase,
  employeeId: number,
): Promise<void> {
  const row = await db
    .prepare(
      `SELECT u.id FROM users u JOIN employee_profiles ep ON ep.user_id = u.id
       WHERE u.id = ? AND u.active = 1`,
    )
    .bind(employeeId)
    .first<Row>();
  if (!row) throw new ApiError(400, "Employee is invalid or inactive");
}

export async function addPayRunAdjustment(
  runId: number,
  createdBy: number,
  input: {
    employeeId: number;
    type: "allowance" | "deduction";
    label: string;
    amountCents: number;
  },
): Promise<AdjustmentRecord> {
  const db = await getDb();
  await requireDraftRunRow(db, runId);
  await requireActiveEmployeeProfile(db, input.employeeId);
  const now = new Date().toISOString();
  const result = await db
    .prepare(
      `INSERT INTO pay_run_adjustments (
         pay_run_id, employee_id, type, label, amount_cents, created_by, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(runId, input.employeeId, input.type, input.label, input.amountCents, createdBy, now, now)
    .run();
  const row = await db
    .prepare("SELECT * FROM pay_run_adjustments WHERE id = ?")
    .bind(Number(result.lastInsertRowid))
    .first<Row>();
  return mapAdjustmentRow(row!);
}

export async function updatePayRunAdjustment(
  runId: number,
  adjustmentId: number,
  input: { type?: "allowance" | "deduction"; label?: string; amountCents?: number },
): Promise<AdjustmentRecord> {
  const db = await getDb();
  await requireDraftRunRow(db, runId);
  const existing = await db
    .prepare("SELECT * FROM pay_run_adjustments WHERE id = ? AND pay_run_id = ?")
    .bind(adjustmentId, runId)
    .first<Row>();
  if (!existing) throw new ApiError(404, "Adjustment not found");
  const type = input.type ?? (String(existing.type) as "allowance" | "deduction");
  const label = input.label ?? String(existing.label);
  const amountCents = input.amountCents ?? Number(existing.amount_cents);
  const now = new Date().toISOString();
  await db
    .prepare(
      `UPDATE pay_run_adjustments SET type = ?, label = ?, amount_cents = ?, updated_at = ?
       WHERE id = ? AND pay_run_id = ?`,
    )
    .bind(type, label, amountCents, now, adjustmentId, runId)
    .run();
  const row = await db
    .prepare("SELECT * FROM pay_run_adjustments WHERE id = ?")
    .bind(adjustmentId)
    .first<Row>();
  return mapAdjustmentRow(row!);
}

export async function deletePayRunAdjustment(
  runId: number,
  adjustmentId: number,
): Promise<{ deleted: true; id: number }> {
  const db = await getDb();
  await requireDraftRunRow(db, runId);
  const existing = await db
    .prepare("SELECT id FROM pay_run_adjustments WHERE id = ? AND pay_run_id = ?")
    .bind(adjustmentId, runId)
    .first<Row>();
  if (!existing) throw new ApiError(404, "Adjustment not found");
  await db.batch([
    db
      .prepare("DELETE FROM pay_run_adjustments WHERE id = ? AND pay_run_id = ?")
      .bind(adjustmentId, runId),
  ]);
  return { deleted: true, id: adjustmentId };
}

function notificationBody(
  periodStart: string,
  periodEnd: string,
  runNumber: number,
  grossCents: number,
  netCents: number,
): string {
  const money = (cents: number): string => `$${(cents / 100).toFixed(2)}`;
  return `Your payslip for ${periodStart} to ${periodEnd} (Run #${runNumber}) has been issued. Gross ${money(grossCents)}, net ${money(netCents)}.`;
}

export async function finalisePayRun(runId: number, managerId: number): Promise<PayRunDetail> {
  const db = await getDb();
  try {
    const row = await getPayRunRow(db, runId);
    if (!row) throw new ApiError(404, "Pay run not found");
    if (String(row.status) !== "draft") {
      throw new ApiError(409, "Pay run is already finalised and immutable");
    }
    const periodStart = String(row.period_start);
    const periodEnd = String(row.period_end);
    const preview = await buildDraftPreview(db, row);
    if (preview.employees.length === 0) {
      throw new ApiError(409, "No approved entries or employees to finalise in this pay run");
    }
    const maxRow = await db
      .prepare("SELECT COALESCE(MAX(run_number), 0) AS maxRun FROM pay_runs WHERE run_number IS NOT NULL")
      .first<Row>();
    const runNumber = Number(maxRow?.maxRun ?? 0) + 1;
    const now = new Date().toISOString();
    const rawSettings = await rawSettingsRow(db);
    const settings = pureSettingsFromRow(rawSettings);
    const rules = await readTaxRules(db);
    const holidays = await listPublicHolidayDates(db);
    const maxPayslipRow = await db
      .prepare("SELECT COALESCE(MAX(id), 0) AS maxId FROM payslips")
      .first<Row>();
    let nextPayslipId = Number(maxPayslipRow?.maxId ?? 0) + 1;

    const employeeCategoryRates = new Map<number, PayCategoryRates>();
    if (preview.employees.length > 0) {
      const employeeIds = preview.employees.map((employee) => employee.employeeId);
      const placeholders = employeeIds.map(() => "?").join(",");
      const categoryRows = await db
        .prepare(
          `SELECT ep.user_id, ep.pay_category_id, pc.normal_rate_cents,
                  pc.sunday_rate_cents, pc.public_holiday_rate_cents
             FROM employee_profiles ep
             LEFT JOIN pay_categories pc ON pc.id = ep.pay_category_id
            WHERE ep.user_id IN (${placeholders})`,
        )
        .bind(...employeeIds)
        .all<Row>();
      for (const row of categoryRows) {
        const rates = categoryRatesFromRow(row);
        if (rates) employeeCategoryRates.set(Number(row.user_id), rates);
      }
    }

    const statements: SqlStatement[] = [];
    const snapshotEmployees: PayRunEmployee[] = [];
    const includedEntryIds: number[] = [];

    for (const employee of preview.employees) {
      const assignedCategoryRates = employeeCategoryRates.get(employee.employeeId) ?? null;
      const payslipId = nextPayslipId;
      nextPayslipId += 1;
      statements.push(
        db
          .prepare(
            `INSERT INTO payslips (
               id, pay_run_id, employee_id, pay_period_start, pay_period_end, run_number,
               ordinary_minutes, overtime_minutes, hourly_rate_cents,
               ordinary_pay_cents, overtime_pay_cents, allowances_cents, deductions_cents,
               gross_cents, taxable_gross_cents, super_cents, payg_cents, net_cents, created_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            payslipId,
            runId,
            employee.employeeId,
            periodStart,
            periodEnd,
            runNumber,
            employee.ordinaryMinutes,
            employee.overtimeMinutes,
            employee.hourlyRateCents,
            employee.ordinaryPayCents,
            employee.overtimePayCents,
            employee.allowancesCents,
            employee.deductionsCents,
            employee.grossCents,
            employee.taxableGrossCents,
            employee.superCents,
            employee.paygCents,
            employee.netCents,
            now,
          ),
      );
      let lineOrder = 0;
      const addLine = (
        lineType: "ordinary" | "overtime" | "allowance" | "deduction" | "super" | "payg",
        workDate: string | null,
        dayType: string | null,
        minutes: number | null,
        hourlyRateCents: number | null,
        dayMultiplierBps: number | null,
        overtimeMultiplierBps: number | null,
        amountCents: number,
        description: string,
      ) => {
        lineOrder += 1;
        statements.push(
          db
            .prepare(
              `INSERT INTO payslip_lines (
                 payslip_id, line_order, line_type, work_date, day_type, minutes,
                 hourly_rate_cents, day_multiplier_bps, overtime_multiplier_bps,
                 amount_cents, description
               ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            )
            .bind(
              payslipId,
              lineOrder,
              lineType,
              workDate,
              dayType,
              minutes,
              hourlyRateCents,
              dayMultiplierBps,
              overtimeMultiplierBps,
              amountCents,
              description,
            ),
        );
      };

      for (const day of employee.days) {
        const lineHourlyRateCents = assignedCategoryRates
          ? effectiveCategoryDayRate(assignedCategoryRates, day.dayType)
          : employee.hourlyRateCents;
        const multiplier = assignedCategoryRates
          ? 10000
          : daysForDayType(day.dayType, settings);
        if (day.ordinaryMinutes > 0) {
          addLine(
            "ordinary",
            day.workDate,
            day.dayType,
            day.ordinaryMinutes,
            lineHourlyRateCents,
            multiplier,
            null,
            day.ordinaryPayCents,
            `Ordinary — ${dayTypeLabel(day.dayType)} (${day.workDate})`,
          );
        }
        if (day.overtimeMinutes > 0) {
          addLine(
            "overtime",
            day.workDate,
            day.dayType,
            day.overtimeMinutes,
            lineHourlyRateCents,
            multiplier,
            settings.overtimeMultiplierBps,
            day.overtimePayCents,
            `Overtime — ${dayTypeLabel(day.dayType)} (${day.workDate})`,
          );
        }
      }
      for (const adjustment of employee.adjustments) {
        addLine(
          adjustment.type,
          null,
          null,
          null,
          null,
          null,
          null,
          adjustment.amountCents,
          adjustment.label,
        );
      }
      addLine(
        "super",
        null,
        null,
        null,
        null,
        null,
        null,
        employee.superCents,
        "Superannuation (estimate)",
      );
      addLine(
        "payg",
        null,
        null,
        null,
        null,
        null,
        null,
        employee.paygCents,
        "PAYG withholding (estimate)",
      );

      snapshotEmployees.push({ ...employee, payslipId });
      includedEntryIds.push(...employee.timesheetEntryIds);
      statements.push(
        db
          .prepare(
            `INSERT INTO notifications (user_id, type, title, body, entity_type, entity_id, read_at, created_at)
             VALUES (?, 'payslip_issued', 'Payslip issued', ?, 'payslip', ?, NULL, ?)`,
          )
          .bind(
            employee.employeeId,
            notificationBody(
              periodStart,
              periodEnd,
              runNumber,
              employee.grossCents,
              employee.netCents,
            ),
            payslipId,
            now,
          ),
      );
    }

    if (includedEntryIds.length > 0) {
      const placeholders = includedEntryIds.map(() => "?").join(",");
      statements.push(
        db
          .prepare(
            `UPDATE timesheet_entries SET pay_run_id = ?
             WHERE id IN (${placeholders}) AND status = 'approved' AND pay_run_id IS NULL`,
          )
          .bind(runId, ...includedEntryIds),
      );
    }

    const settingsSnapshot = JSON.stringify({
      settings,
      taxRules: {
        taxYear: rules.taxYear,
        medicareLevyBps: rules.medicareLevyBps,
        brackets: rules.brackets,
        disclaimer: rules.disclaimer,
      },
      publicHolidays: holidays,
      capturedAt: now,
    });
    const totalsSnapshot = JSON.stringify({
      ...preview.totals,
      totals: preview.totals,
      employees: snapshotEmployees,
    });
    statements.push(
      db
        .prepare(
          `UPDATE pay_runs SET
             status = 'finalised', run_number = ?, finalised_by = ?, finalised_at = ?,
             settings_snapshot = ?, totals_snapshot = ?, updated_at = ?
           WHERE id = ? AND status = 'draft' AND run_number IS NULL`,
        )
        .bind(runNumber, managerId, now, settingsSnapshot, totalsSnapshot, now, runId),
    );

    await db.batch(statements);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (/unique|constraint/i.test(String((error as Error)?.message ?? ""))) {
      throw new ApiError(
        409,
        "Pay run could not be finalised because it is locked or already finalised",
      );
    }
    throw error;
  }
  return (await getPayRunDetail(runId))!;
}

// ---------------------------------------------------------------------------
// Payslips and CSV
// ---------------------------------------------------------------------------

export async function listPayslipRecords(
  opts: { employeeId?: number } = {},
): Promise<PayslipSummaryRecord[]> {
  const db = await getDb();
  const params: number[] = [];
  let where = "WHERE pr.status = 'finalised'";
  if (opts.employeeId !== undefined) {
    where += " AND p.employee_id = ?";
    params.push(opts.employeeId);
  }
  const rows = await db
    .prepare(
      `SELECT p.id, p.pay_run_id, p.run_number, p.employee_id, p.pay_period_start,
              p.pay_period_end, p.ordinary_minutes, p.overtime_minutes,
              p.gross_cents, p.super_cents, p.payg_cents, p.deductions_cents, p.net_cents,
              p.created_at, u.email, ep.first_name, ep.last_name
       FROM payslips p
       JOIN pay_runs pr ON pr.id = p.pay_run_id
       JOIN users u ON u.id = p.employee_id
       LEFT JOIN employee_profiles ep ON ep.user_id = p.employee_id
       ${where}
       ORDER BY p.pay_period_start DESC, p.id DESC`,
    )
    .bind(...params)
    .all<Row>();
  return rows.map((row) => ({
    id: Number(row.id),
    payRunId: Number(row.pay_run_id),
    runNumber: Number(row.run_number),
    employeeId: Number(row.employee_id),
    employeeName: fullName(
      row.first_name,
      row.last_name,
      row.email,
      `Employee ${row.employee_id}`,
    ),
    payPeriodStart: String(row.pay_period_start),
    payPeriodEnd: String(row.pay_period_end),
    ordinaryMinutes: Number(row.ordinary_minutes),
    overtimeMinutes: Number(row.overtime_minutes),
    grossCents: Number(row.gross_cents),
    superCents: Number(row.super_cents),
    paygCents: Number(row.payg_cents),
    deductionsCents: Number(row.deductions_cents),
    netCents: Number(row.net_cents),
    createdAt: String(row.created_at),
  }));
}

export async function getPayslipDetail(id: number): Promise<PayslipDetailRecord | null> {
  const db = await getDb();
  const row = await db
    .prepare(
      `SELECT p.*, u.email, ep.first_name, ep.last_name
       FROM payslips p
       JOIN pay_runs pr ON pr.id = p.pay_run_id
       JOIN users u ON u.id = p.employee_id
       LEFT JOIN employee_profiles ep ON ep.user_id = p.employee_id
       WHERE p.id = ? AND pr.status = 'finalised'`,
    )
    .bind(id)
    .first<Row>();
  if (!row) return null;

  const lineRows = await db
    .prepare(
      `SELECT id, line_order, line_type, work_date, day_type, minutes,
              hourly_rate_cents, day_multiplier_bps, overtime_multiplier_bps,
              amount_cents, description
       FROM payslip_lines WHERE payslip_id = ? ORDER BY line_order ASC, id ASC`,
    )
    .bind(id)
    .all<Row>();
  const lines: PayslipLineRecord[] = lineRows.map((line) => ({
    id: Number(line.id),
    lineOrder: Number(line.line_order),
    lineType: String(line.line_type) as PayslipLineRecord["lineType"],
    description: String(line.description),
    workDate: optionalText(line.work_date),
    dayType: optionalText(line.day_type),
    minutes: optionalNumber(line.minutes),
    hourlyRateCents: optionalNumber(line.hourly_rate_cents),
    dayMultiplierBps: optionalNumber(line.day_multiplier_bps),
    overtimeMultiplierBps: optionalNumber(line.overtime_multiplier_bps),
    amountCents: Number(line.amount_cents),
  }));

  interface DayAccumulator {
    workDate: string;
    dayType: string;
    ordinaryMinutes: number;
    overtimeMinutes: number;
    ordinaryPayCents: number;
    overtimePayCents: number;
  }
  const dayMap = new Map<string, DayAccumulator>();
  for (const line of lines) {
    if ((line.lineType !== "ordinary" && line.lineType !== "overtime") || !line.workDate || !line.dayType) {
      continue;
    }
    const key = `${line.workDate}|${line.dayType}`;
    const entry =
      dayMap.get(key) ??
      ({
        workDate: line.workDate,
        dayType: line.dayType,
        ordinaryMinutes: 0,
        overtimeMinutes: 0,
        ordinaryPayCents: 0,
        overtimePayCents: 0,
      } satisfies DayAccumulator);
    if (line.lineType === "ordinary") {
      entry.ordinaryMinutes += line.minutes ?? 0;
      entry.ordinaryPayCents += line.amountCents;
    } else {
      entry.overtimeMinutes += line.minutes ?? 0;
      entry.overtimePayCents += line.amountCents;
    }
    dayMap.set(key, entry);
  }
  const days: PayslipDay[] = Array.from(dayMap.values())
    .sort((a, b) => (a.workDate < b.workDate ? -1 : a.workDate > b.workDate ? 1 : 0))
    .map((day) => ({
      workDate: day.workDate,
      dayType: (day.dayType as DayType) ?? "weekday",
      minutes: day.ordinaryMinutes + day.overtimeMinutes,
      ordinaryMinutes: day.ordinaryMinutes,
      overtimeMinutes: day.overtimeMinutes,
      ordinaryPayCents: day.ordinaryPayCents,
      overtimePayCents: day.overtimePayCents,
    }));

  const adjustments: PayslipAdjustmentRecord[] = lines
    .filter((line) => line.lineType === "allowance" || line.lineType === "deduction")
    .map((line) => ({
      type: line.lineType as "allowance" | "deduction",
      label: line.description,
      amountCents: line.amountCents,
    }));

  const payPeriodStart = String(row.pay_period_start);
  const payPeriodEnd = String(row.pay_period_end);
  return {
    id: Number(row.id),
    payRunId: Number(row.pay_run_id),
    runNumber: Number(row.run_number),
    employeeId: Number(row.employee_id),
    employeeName: fullName(
      row.first_name,
      row.last_name,
      row.email,
      `Employee ${row.employee_id}`,
    ),
    email: String(row.email ?? ""),
    payPeriodStart,
    payPeriodEnd,
    periodDays: getPeriodDays(payPeriodStart, payPeriodEnd),
    hourlyRateCents: Number(row.hourly_rate_cents),
    ordinaryMinutes: Number(row.ordinary_minutes),
    overtimeMinutes: Number(row.overtime_minutes),
    ordinaryPayCents: Number(row.ordinary_pay_cents),
    overtimePayCents: Number(row.overtime_pay_cents),
    allowancesCents: Number(row.allowances_cents),
    deductionsCents: Number(row.deductions_cents),
    grossCents: Number(row.gross_cents),
    taxableGrossCents: Number(row.taxable_gross_cents),
    superCents: Number(row.super_cents),
    paygCents: Number(row.payg_cents),
    netCents: Number(row.net_cents),
    days,
    lines,
    adjustments,
    createdAt: String(row.created_at),
  };
}

export function formatCentsExact(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(cents));
  const whole = Math.floor(abs / 100);
  const fraction = abs % 100;
  return `${sign}${whole}.${String(fraction).padStart(2, "0")}`;
}

function formatHoursExact(minutes: number): string {
  const hundredths = roundHalfUpRatio(minutes * 100, 60);
  const whole = Math.floor(hundredths / 100);
  const fraction = hundredths % 100;
  return `${whole}.${String(fraction).padStart(2, "0")}`;
}

function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export async function buildPayRunCsv(runId: number): Promise<{ runNumber: number; csv: string }> {
  const db = await getDb();
  const runRow = await db
    .prepare("SELECT id, status, run_number FROM pay_runs WHERE id = ?")
    .bind(runId)
    .first<Row>();
  if (!runRow) throw new ApiError(404, "Pay run not found");
  if (String(runRow.status) !== "finalised" || runRow.run_number === null || runRow.run_number === undefined) {
    throw new ApiError(409, "Pay run must be finalised before CSV export");
  }
  const runNumber = Number(runRow.run_number);
  const rows = await db
    .prepare(
      `SELECT p.id, p.employee_id, p.pay_period_start, p.pay_period_end,
              p.ordinary_minutes, p.overtime_minutes, p.ordinary_pay_cents,
              p.overtime_pay_cents, p.allowances_cents, p.deductions_cents,
              p.gross_cents, p.super_cents, p.payg_cents, p.net_cents,
              u.email, ep.first_name, ep.last_name
       FROM payslips p
       JOIN users u ON u.id = p.employee_id
       LEFT JOIN employee_profiles ep ON ep.user_id = p.employee_id
       WHERE p.pay_run_id = ?
       ORDER BY p.employee_id ASC, p.id ASC`,
    )
    .bind(runId)
    .all<Row>();
  const header = [
    "employee",
    "email",
    "period_start",
    "period_end",
    "ordinary_hours",
    "overtime_hours",
    "ordinary_pay",
    "overtime_pay",
    "allowances",
    "deductions",
    "gross",
    "super",
    "payg",
    "net",
  ].join(",");
  const lines = rows.map((row) => {
    const employeeName = fullName(
      row.first_name,
      row.last_name,
      row.email,
      `Employee ${row.employee_id}`,
    );
    const cells = [
      employeeName,
      String(row.email ?? ""),
      String(row.pay_period_start),
      String(row.pay_period_end),
      formatHoursExact(Number(row.ordinary_minutes)),
      formatHoursExact(Number(row.overtime_minutes)),
      formatCentsExact(Number(row.ordinary_pay_cents)),
      formatCentsExact(Number(row.overtime_pay_cents)),
      formatCentsExact(Number(row.allowances_cents)),
      formatCentsExact(Number(row.deductions_cents)),
      formatCentsExact(Number(row.gross_cents)),
      formatCentsExact(Number(row.super_cents)),
      formatCentsExact(Number(row.payg_cents)),
      formatCentsExact(Number(row.net_cents)),
    ];
    return cells.map(csvEscape).join(",");
  });
  return { runNumber, csv: `${header}\n${lines.join("\n")}\n` };
}
