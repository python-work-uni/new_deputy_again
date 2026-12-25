/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect } from "@playwright/test";
import type { HttpClient, ApiResponse } from "./http";
import { expectJsonContent } from "./assertions";
import { execSql, queryOne } from "./db";
import {
  approveTimesheet,
  cleanupPhase3,
  createManualEntryFor,
  snapshotPhase3,
  type ManualEntryOptions,
  type Phase3Snapshot,
} from "./phase3";
import type { Directory } from "./phase2";

// Shared Phase 4 E2E helpers: payroll settings/holidays/pay-run/payslip/CSV API
// wrappers, approved-timesheet fixtures, deterministic snapshot/cleanup hooks
// (including restoration of payroll settings) and CSV parsing utilities.

export const DEFAULT_PAYROLL_SETTINGS = {
  superRateBps: 1200,
  overtimeThresholdMinutes: 480,
  overtimeMultiplierBps: 15000,
  weekdayMultiplierBps: 10000,
  saturdayMultiplierBps: 12500,
  sundayMultiplierBps: 15000,
  publicHolidayMultiplierBps: 25000,
} as const;

export const PAYG_DISCLAIMER = "PAYG withholding estimate only — not ATO-certified.";

export async function getPayrollSettings(client: HttpClient): Promise<Record<string, any>> {
  return expectJsonContent(await client.get("/api/payroll/settings"), 200) as Record<string, any>;
}

export function patchPayrollSettingsRaw(client: HttpClient, data: Record<string, unknown>) {
  return client.patch("/api/payroll/settings", { data });
}

export async function patchPayrollSettings(
  client: HttpClient,
  data: Record<string, unknown>,
): Promise<Record<string, any>> {
  return expectJsonContent(await patchPayrollSettingsRaw(client, data), 200) as Record<string, any>;
}

export async function restorePayrollSettings(
  client: HttpClient,
  baseline: Record<string, any>,
): Promise<void> {
  const settings = baseline.settings ?? baseline;
  const data: Record<string, unknown> = {};
  for (const key of Object.keys(DEFAULT_PAYROLL_SETTINGS)) {
    if (settings[key] !== undefined) data[key] = settings[key];
  }
  if (Object.keys(data).length === 0) return;
  await client.patch("/api/payroll/settings", { data });
}

export async function getHolidays(client: HttpClient): Promise<Array<Record<string, any>>> {
  return expectJsonContent(await client.get("/api/payroll/holidays"), 200).holidays as Array<
    Record<string, any>
  >;
}

export function createHolidayRaw(client: HttpClient, data: Record<string, unknown>) {
  return client.post("/api/payroll/holidays", { data });
}

export async function createHoliday(
  client: HttpClient,
  data: Record<string, unknown>,
): Promise<Record<string, any>> {
  return expectJsonContent(await createHolidayRaw(client, data), 201).holiday as Record<string, any>;
}

export function updateHolidayRaw(
  client: HttpClient,
  id: number | string,
  data: Record<string, unknown>,
) {
  return client.patch(`/api/payroll/holidays/${id}`, { data });
}

export function deleteHolidayRaw(client: HttpClient, id: number | string) {
  return client.delete(`/api/payroll/holidays/${id}`);
}

export async function listPayRuns(client: HttpClient): Promise<Array<Record<string, any>>> {
  return expectJsonContent(await client.get("/api/payroll/pay-runs"), 200).payRuns as Array<
    Record<string, any>
  >;
}

export function createPayRunRaw(client: HttpClient, data: Record<string, unknown>) {
  return client.post("/api/payroll/pay-runs", { data });
}

export async function createPayRun(
  client: HttpClient,
  periodStart: string,
  periodEnd: string,
): Promise<Record<string, any>> {
  return expectJsonContent(
    await createPayRunRaw(client, { periodStart, periodEnd }),
    201,
  ).payRun as Record<string, any>;
}

export function getPayRunRaw(client: HttpClient, id: number | string) {
  return client.get(`/api/payroll/pay-runs/${id}`);
}

export async function getPayRun(
  client: HttpClient,
  id: number | string,
): Promise<Record<string, any>> {
  return expectJsonContent(await getPayRunRaw(client, id), 200).payRun as Record<string, any>;
}

export function deletePayRunRaw(client: HttpClient, id: number | string) {
  return client.delete(`/api/payroll/pay-runs/${id}`);
}

export function recalculatePayRunRaw(client: HttpClient, id: number | string) {
  return client.post(`/api/payroll/pay-runs/${id}/recalculate`, { data: {} });
}

export async function recalculatePayRun(
  client: HttpClient,
  id: number | string,
): Promise<Record<string, any>> {
  return expectJsonContent(await recalculatePayRunRaw(client, id), 200).payRun as Record<string, any>;
}

export function addAdjustmentRaw(
  client: HttpClient,
  runId: number | string,
  data: Record<string, unknown>,
) {
  return client.post(`/api/payroll/pay-runs/${runId}/adjustments`, { data });
}

export async function addAdjustment(
  client: HttpClient,
  runId: number | string,
  data: Record<string, unknown>,
): Promise<Record<string, any>> {
  return expectJsonContent(await addAdjustmentRaw(client, runId, data), 201)
    .adjustment as Record<string, any>;
}

export function updateAdjustmentRaw(
  client: HttpClient,
  runId: number | string,
  adjustmentId: number | string,
  data: Record<string, unknown>,
) {
  return client.patch(`/api/payroll/pay-runs/${runId}/adjustments/${adjustmentId}`, { data });
}

export function deleteAdjustmentRaw(
  client: HttpClient,
  runId: number | string,
  adjustmentId: number | string,
) {
  return client.delete(`/api/payroll/pay-runs/${runId}/adjustments/${adjustmentId}`);
}

export function finalisePayRunRaw(client: HttpClient, id: number | string) {
  return client.post(`/api/payroll/pay-runs/${id}/finalise`, { data: {} });
}

export async function finalisePayRun(
  client: HttpClient,
  id: number | string,
): Promise<Record<string, any>> {
  return expectJsonContent(await finalisePayRunRaw(client, id), 200).payRun as Record<string, any>;
}

export function listPayslipsRaw(client: HttpClient, query: Record<string, string | number> = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) params.set(key, String(value));
  const qs = params.toString();
  return client.get(qs ? `/api/payroll/payslips?${qs}` : "/api/payroll/payslips");
}

export async function listPayslips(
  client: HttpClient,
  query: Record<string, string | number> = {},
): Promise<Array<Record<string, any>>> {
  return expectJsonContent(await listPayslipsRaw(client, query), 200).payslips as Array<
    Record<string, any>
  >;
}

export function getPayslipRaw(client: HttpClient, id: number | string) {
  return client.get(`/api/payroll/payslips/${id}`);
}

export async function getPayslip(
  client: HttpClient,
  id: number | string,
): Promise<Record<string, any>> {
  return expectJsonContent(await getPayslipRaw(client, id), 200).payslip as Record<string, any>;
}

export function exportPayRunCsvRaw(client: HttpClient, id: number | string) {
  return client.get(`/api/payroll/pay-runs/${id}/export.csv`);
}

export function exportPayRunCsvText(res: ApiResponse): string {
  expect(res.status, `expected 200 CSV but got ${res.status}: ${res.text}`).toBe(200);
  expect(res.headers.get("content-type") ?? "", "CSV content-type").toMatch(/text\/csv/i);
  expect(res.headers.get("content-disposition") ?? "", "CSV attachment header").toMatch(
    /attachment;\s*filename="?pay-run-\d+\.csv"?/i,
  );
  return res.text;
}

export function csvToRows(text: string): Array<Record<string, string>> {
  const lines = text.replace(/\r\n/g, "\n").split("\n").filter((line) => line.length > 0);
  expect(lines.length, "CSV must include a header row").toBeGreaterThan(0);
  const parseLine = (line: string): string[] => {
    const cells: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"') {
          if (line[i + 1] === '"') {
            current += '"';
            i += 1;
          } else {
            inQuotes = false;
          }
        } else {
          current += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        cells.push(current);
        current = "";
      } else {
        current += ch;
      }
    }
    cells.push(current);
    return cells;
  };
  const header = parseLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cells = parseLine(line);
    const row: Record<string, string> = {};
    header.forEach((key, index) => {
      row[key] = cells[index] ?? "";
    });
    return row;
  });
}

export function csvHeaderColumns(text: string): string[] {
  const firstLine = text.replace(/\r\n/g, "\n").split("\n")[0] ?? "";
  return firstLine.split(",");
}

export async function createApprovedEntryFor(
  manager: HttpClient,
  directory: Directory,
  employeeEmail: string,
  date: string,
  startTime: string,
  endTime: string,
  opts: ManualEntryOptions = {},
): Promise<Record<string, any>> {
  const entry = await createManualEntryFor(manager, directory, employeeEmail, date, startTime, endTime, opts);
  return approveTimesheet(manager, entry.id);
}

export function centsToAud(cents: number | string): string {
  return (Number(cents) / 100).toFixed(2);
}

export function minutesToHours(minutes: number | string): string {
  return (Number(minutes) / 60).toFixed(2);
}

// ---------------------------------------------------------------------------
// Fixture/DB snapshot and cleanup
// ---------------------------------------------------------------------------

export interface Phase4Snapshot {
  phase3: Phase3Snapshot;
  payRunId: number;
  adjustmentId: number;
  payslipId: number;
  payslipLineId: number;
  holidayId: number;
  notificationId: number;
}

function maxTableId(table: string): number {
  try {
    const row = queryOne(`SELECT COALESCE(MAX(id), 0) AS maxId FROM ${table}`);
    return Number(row?.maxId ?? 0);
  } catch {
    return 0;
  }
}

export function snapshotPhase4(): Phase4Snapshot {
  return {
    phase3: snapshotPhase3(),
    payRunId: maxTableId("pay_runs"),
    adjustmentId: maxTableId("pay_run_adjustments"),
    payslipId: maxTableId("payslips"),
    payslipLineId: maxTableId("payslip_lines"),
    holidayId: maxTableId("public_holidays"),
    notificationId: maxTableId("notifications"),
  };
}

function safeExec(sql: string, ...params: any[]): void {
  try {
    execSql(sql, ...params);
  } catch {
    // Payroll tables may be missing during the red phase; cleanup stays best-effort.
  }
}

/** Best-effort cleanup of Phase 4 rows created after the snapshot, restoring settings. */
export async function cleanupPhase4(
  snapshot: Phase4Snapshot,
  opts: {
    manager?: HttpClient;
    baselineSettings?: Record<string, any>;
    shiftIds?: Array<number | string | null | undefined>;
  } = {},
): Promise<void> {
  if (opts.manager && opts.baselineSettings) {
    try {
      await restorePayrollSettings(opts.manager, opts.baselineSettings);
    } catch {
      // settings API may be missing during the red phase
    }
  }
  await cleanupPhase3(snapshot.phase3, { manager: opts.manager, shiftIds: opts.shiftIds });
  safeExec("UPDATE timesheet_entries SET pay_run_id = NULL WHERE pay_run_id > ?", snapshot.payRunId);
  safeExec("DELETE FROM payslip_lines WHERE id > ?", snapshot.payslipLineId);
  safeExec("DELETE FROM payslips WHERE id > ?", snapshot.payslipId);
  safeExec("DELETE FROM pay_run_adjustments WHERE id > ?", snapshot.adjustmentId);
  safeExec("DELETE FROM pay_runs WHERE id > ?", snapshot.payRunId);
  safeExec("DELETE FROM public_holidays WHERE id > ?", snapshot.holidayId);
  safeExec("DELETE FROM notifications WHERE id > ?", snapshot.notificationId);
}
