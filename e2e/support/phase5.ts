/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect } from "@playwright/test";
import type { HttpClient, ApiResponse } from "./http";
import { expectJsonContent } from "./assertions";
import { execSql, queryAll, queryOne, withDb } from "./db";
import { addDays, sydneyToday, weekStartOf } from "./phase2";
import { utcToLocalParts } from "./phase3";
import {
  cleanupPhase4,
  snapshotPhase4,
  type Phase4Snapshot,
} from "./phase4";

// Shared Phase 5 E2E helpers: news/messaging/dashboard API wrappers,
// deterministic DB fixtures + snapshot/cleanup hooks for the new Phase 5
// tables, and independent expected-value calculators matching the contract.

export const SEEDED_NEWS_TITLE = "Welcome to the Kestrel Pavilion team hub";
export const SEEDED_NEWS_BODY =
  "Share updates, announcements and team news here. Say hello in the Team channel.";
export const SEEDED_CHANNEL_NAME = "Team";
export const SEEDED_CHANNEL_MESSAGES = [
  "Welcome to the Team channel — share shift notes and updates here.",
  "Thanks Maya — ready for the weekend roster.",
];
export const SEEDED_DM_MESSAGES = [
  "Hi Maya, can you confirm my Friday shift?",
  "Confirmed — see you Friday at 9:00 am.",
];

export const ONLINE_ONLY_PATTERN = /online|offline|network/i;

// ---------------------------------------------------------------------------
// News API
// ---------------------------------------------------------------------------

export async function listNews(client: HttpClient): Promise<Array<Record<string, any>>> {
  const body = expectJsonContent(await client.get("/api/news"), 200);
  return body.posts as Array<Record<string, any>>;
}

export function createNewsRaw(client: HttpClient, data: Record<string, unknown>) {
  return client.post("/api/news", { data });
}

export async function createNews(
  client: HttpClient,
  data: Record<string, unknown>,
): Promise<Record<string, any>> {
  return expectJsonContent(await createNewsRaw(client, data), 201).post as Record<string, any>;
}

export function updateNewsRaw(
  client: HttpClient,
  id: number | string,
  data: Record<string, unknown>,
) {
  return client.patch(`/api/news/${id}`, { data });
}

export function deleteNewsRaw(client: HttpClient, id: number | string) {
  return client.delete(`/api/news/${id}`);
}

// ---------------------------------------------------------------------------
// Messaging API
// ---------------------------------------------------------------------------

export function listConversationsRaw(client: HttpClient, filter?: string) {
  const query = filter ? `?filter=${encodeURIComponent(filter)}` : "";
  return client.get(`/api/team/conversations${query}`);
}

export async function listConversations(
  client: HttpClient,
  filter?: string,
): Promise<Array<Record<string, any>>> {
  const body = expectJsonContent(await listConversationsRaw(client, filter), 200);
  return body.conversations as Array<Record<string, any>>;
}

export function createChannelRaw(client: HttpClient, data: Record<string, unknown>) {
  return client.post("/api/team/channels", { data });
}

export async function createChannel(
  client: HttpClient,
  name: string,
): Promise<Record<string, any>> {
  return expectJsonContent(await createChannelRaw(client, { name }), 201).channel as Record<
    string,
    any
  >;
}

export function getChannelMessagesRaw(client: HttpClient, id: number | string) {
  return client.get(`/api/team/channels/${id}/messages`);
}

export async function getChannelMessages(
  client: HttpClient,
  id: number | string,
): Promise<{ channel: Record<string, any>; messages: Array<Record<string, any>> }> {
  return expectJsonContent(await getChannelMessagesRaw(client, id), 200);
}

export function sendChannelMessageRaw(
  client: HttpClient,
  id: number | string,
  data: Record<string, unknown>,
) {
  return client.post(`/api/team/channels/${id}/messages`, { data });
}

export async function sendChannelMessage(
  client: HttpClient,
  id: number | string,
  body: string,
): Promise<Record<string, any>> {
  return expectJsonContent(await sendChannelMessageRaw(client, id, { body }), 201)
    .message as Record<string, any>;
}

export function markChannelReadRaw(client: HttpClient, id: number | string) {
  return client.post(`/api/team/channels/${id}/read`, { data: {} });
}

export async function markChannelRead(
  client: HttpClient,
  id: number | string,
): Promise<Record<string, any>> {
  return expectJsonContent(await markChannelReadRaw(client, id), 200);
}

export function createConversationRaw(client: HttpClient, data: Record<string, unknown>) {
  return client.post("/api/team/conversations", { data });
}

export async function createConversation(
  client: HttpClient,
  userId: number | string,
): Promise<{ conversation: Record<string, any>; created: boolean; status: number }> {
  const res = await createConversationRaw(client, { userId: Number(userId) });
  expect([200, 201], `create conversation failed: ${res.status} ${res.text}`).toContain(res.status);
  const body = expectJsonContent(res, res.status);
  return {
    conversation: body.conversation as Record<string, any>,
    created: Boolean(body.created),
    status: res.status,
  };
}

export function getConversationMessagesRaw(client: HttpClient, id: number | string) {
  return client.get(`/api/team/conversations/${id}/messages`);
}

export async function getConversationMessages(
  client: HttpClient,
  id: number | string,
): Promise<{ conversation: Record<string, any>; messages: Array<Record<string, any>> }> {
  return expectJsonContent(await getConversationMessagesRaw(client, id), 200);
}

export function sendConversationMessageRaw(
  client: HttpClient,
  id: number | string,
  data: Record<string, unknown>,
) {
  return client.post(`/api/team/conversations/${id}/messages`, { data });
}

export async function sendConversationMessage(
  client: HttpClient,
  id: number | string,
  body: string,
): Promise<Record<string, any>> {
  return expectJsonContent(await sendConversationMessageRaw(client, id, { body }), 201)
    .message as Record<string, any>;
}

export function markConversationReadRaw(client: HttpClient, id: number | string) {
  return client.post(`/api/team/conversations/${id}/read`, { data: {} });
}

export async function markConversationRead(
  client: HttpClient,
  id: number | string,
): Promise<Record<string, any>> {
  return expectJsonContent(await markConversationReadRaw(client, id), 200);
}

// ---------------------------------------------------------------------------
// Dashboard API
// ---------------------------------------------------------------------------

export async function getDashboard(client: HttpClient): Promise<Record<string, any>> {
  return expectJsonContent(await client.get("/api/dashboard"), 200) as Record<string, any>;
}

export function getDashboardRaw(client: HttpClient): Promise<ApiResponse> {
  return client.get("/api/dashboard");
}

// ---------------------------------------------------------------------------
// Staff fixture helper (for active-user rules)
// ---------------------------------------------------------------------------

export async function createTempStaff(
  manager: HttpClient,
  overrides: Record<string, unknown> = {},
): Promise<Record<string, any>> {
  const locations = expectJsonContent(await manager.get("/api/locations"), 200)
    .locations as Array<Record<string, any>>;
  const areas = expectJsonContent(await manager.get("/api/areas"), 200).areas as Array<
    Record<string, any>
  >;
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const payload: Record<string, unknown> = {
    firstName: "Temp",
    lastName: `Phase5${suffix}`,
    preferredName: "Temp",
    email: `phase5.${suffix}@kestrel.test`,
    phone: "0400 555 000",
    employmentType: "casual",
    startDate: "2026-01-15",
    primaryLocationId: Number(locations[0].id),
    areaId: Number(areas[0].id),
    hourlyRateCents: 2500,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    role: "employee",
    ...overrides,
  };
  const res = await manager.post("/api/staff", { data: payload });
  return expectJsonContent(res, 201).staff as Record<string, any>;
}

// ---------------------------------------------------------------------------
// DB fixtures + snapshot/cleanup
// ---------------------------------------------------------------------------

export interface Phase5Snapshot {
  phase4: Phase4Snapshot;
  newsId: number;
  channelId: number;
  conversationId: number;
  messageId: number;
  readMarkerId: number;
  leaveId: number;
  offerId: number;
  swapId: number;
  userId: number;
  notificationId: number;
}

function maxId(table: string): number {
  try {
    const row = queryOne(`SELECT COALESCE(MAX(id), 0) AS max_id FROM ${table}`);
    return Number(row?.max_id ?? 0);
  } catch {
    return 0;
  }
}

export function snapshotPhase5(): Phase5Snapshot {
  return {
    phase4: snapshotPhase4(),
    newsId: maxId("news_posts"),
    channelId: maxId("channels"),
    conversationId: maxId("conversations"),
    messageId: maxId("messages"),
    readMarkerId: maxId("read_markers"),
    leaveId: maxId("leave_requests"),
    offerId: maxId("shift_offers"),
    swapId: maxId("shift_swaps"),
    userId: maxId("users"),
    notificationId: maxId("notifications"),
  };
}

function safeExec(sql: string, ...params: any[]): void {
  try {
    execSql(sql, ...params);
  } catch {
    // Phase 5 tables may be missing during the red phase; cleanup stays best-effort.
  }
}

export async function cleanupPhase5(
  snapshot: Phase5Snapshot,
  opts: {
    manager?: HttpClient;
    baselineSettings?: Record<string, any>;
    shiftIds?: Array<number | string | null | undefined>;
  } = {},
): Promise<void> {
  safeExec("DELETE FROM read_markers WHERE id > ?", snapshot.readMarkerId);
  safeExec("DELETE FROM messages WHERE id > ?", snapshot.messageId);
  safeExec(
    "DELETE FROM conversation_participants WHERE conversation_id > ?",
    snapshot.conversationId,
  );
  safeExec("DELETE FROM conversations WHERE id > ?", snapshot.conversationId);
  safeExec("DELETE FROM channels WHERE id > ?", snapshot.channelId);
  safeExec("DELETE FROM news_posts WHERE id > ?", snapshot.newsId);
  safeExec("DELETE FROM leave_requests WHERE id > ?", snapshot.leaveId);
  safeExec("DELETE FROM shift_offers WHERE id > ?", snapshot.offerId);
  safeExec("DELETE FROM shift_swaps WHERE id > ?", snapshot.swapId);
  safeExec("DELETE FROM employee_profiles WHERE user_id > ?", snapshot.userId);
  safeExec("DELETE FROM sessions WHERE user_id > ?", snapshot.userId);
  safeExec("DELETE FROM users WHERE id > ?", snapshot.userId);
  await cleanupPhase4(snapshot.phase4, opts);
  safeExec("DELETE FROM notifications WHERE id > ?", snapshot.notificationId);
}

export function insertAcceptedOfferFixture(input: {
  shiftId: number | string;
  originalEmployeeId: number | string;
  targetEmployeeId: number | string;
  note?: string;
}): number {
  const now = new Date().toISOString();
  return withDb((db) => {
    const result = db
      .prepare(
        `INSERT INTO shift_offers (
           shift_id, original_employee_id, target_type, target_employee_id, target_location_id,
           note, status, accepted_by, accepted_at, manager_note, decided_by, decided_at,
           created_at, updated_at
         ) VALUES (?, ?, 'employee', ?, NULL, ?, 'accepted', ?, ?, NULL, NULL, NULL, ?, ?)`,
      )
      .run(
        input.shiftId,
        input.originalEmployeeId,
        input.targetEmployeeId,
        input.note ?? "Phase 5 accepted offer fixture",
        input.targetEmployeeId,
        now,
        now,
        now,
      );
    return Number(result.lastInsertRowid);
  });
}

export function insertAcceptedSwapFixture(input: {
  requesterShiftId: number | string;
  targetShiftId: number | string;
  requesterId: number | string;
  targetEmployeeId: number | string;
  note?: string;
}): number {
  const now = new Date().toISOString();
  return withDb((db) => {
    const result = db
      .prepare(
        `INSERT INTO shift_swaps (
           requester_shift_id, target_shift_id, requester_id, target_employee_id, note,
           status, accepted_at, manager_note, decided_by, decided_at, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, 'accepted', ?, NULL, NULL, NULL, ?, ?)`,
      )
      .run(
        input.requesterShiftId,
        input.targetShiftId,
        input.requesterId,
        input.targetEmployeeId,
        input.note ?? "Phase 5 accepted swap fixture",
        now,
        now,
        now,
      );
    return Number(result.lastInsertRowid);
  });
}

export function insertNotificationFixture(
  userId: number | string,
  input: { type?: string; title: string; body: string },
): number {
  const now = new Date().toISOString();
  return withDb((db) => {
    const result = db
      .prepare(
        `INSERT INTO notifications (user_id, type, title, body, entity_type, entity_id, read_at, created_at)
         VALUES (?, ?, ?, ?, NULL, NULL, NULL, ?)`,
      )
      .run(userId, input.type ?? "phase5_fixture", input.title, input.body, now);
    return Number(result.lastInsertRowid);
  });
}

// ---------------------------------------------------------------------------
// Independent expected dashboard calculators (pinned contract arithmetic)
// ---------------------------------------------------------------------------

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function shiftSpanMinutes(startTime: string, endTime: string): number {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  if (end > start) return end - start;
  if (end < start) return end + 24 * 60 - start;
  return 0;
}

function halfUpRatio(numerator: number, denominator: number): number {
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

export interface ExpectedManagerMetrics {
  onShiftToday: number;
  scheduledToday: number;
  openShifts: number;
  week: {
    scheduledMinutes: number;
    labourCostCents: number;
    publishedShiftCount: number;
  };
}

export function expectedManagerMetrics(nowTime?: string): ExpectedManagerMetrics {
  const today = sydneyToday();
  const weekStart = weekStartOf(today);
  const weekEnd = addDays(weekStart, 6);
  const currentTime = nowTime ?? utcToLocalParts(new Date().toISOString()).time;
  const nowMinutes = timeToMinutes(currentTime);
  const rows = queryAll(
    `SELECT s.id, s.employee_id, s.status, s.work_date, s.start_time, s.end_time,
            s.break_minutes, p.hourly_rate_cents AS hourly_rate_cents
       FROM shifts s
       LEFT JOIN employee_profiles p ON p.user_id = s.employee_id
      WHERE s.status = 'published'`,
  );

  let onShiftToday = 0;
  let scheduledToday = 0;
  let openShifts = 0;
  let scheduledMinutes = 0;
  let labourCostCents = 0;
  let publishedShiftCount = 0;

  for (const row of rows) {
    const employeeId = row.employee_id === null ? null : Number(row.employee_id);
    const workDate = String(row.work_date);
    const startTime = String(row.start_time);
    const endTime = String(row.end_time);
    if (employeeId === null) {
      if (workDate >= today) openShifts += 1;
      continue;
    }
    if (workDate === today) {
      scheduledToday += 1;
      const start = timeToMinutes(startTime);
      const end = timeToMinutes(endTime);
      const inProgress =
        end > start
          ? nowMinutes >= start && nowMinutes < end
          : end < start
            ? nowMinutes >= start
            : false;
      if (inProgress) onShiftToday += 1;
    }
    if (workDate >= weekStart && workDate <= weekEnd) {
      const payable = Math.max(
        0,
        shiftSpanMinutes(startTime, endTime) - Number(row.break_minutes ?? 0),
      );
      const rate = row.hourly_rate_cents === null ? 0 : Number(row.hourly_rate_cents);
      scheduledMinutes += payable;
      labourCostCents += halfUpRatio(payable * rate, 60);
      publishedShiftCount += 1;
    }
  }

  return {
    onShiftToday,
    scheduledToday,
    openShifts,
    week: { scheduledMinutes, labourCostCents, publishedShiftCount },
  };
}

function countSql(sql: string, ...params: any[]): number {
  const row = queryOne(sql, ...params);
  return Number(row?.count ?? 0);
}

export function expectedManagerPendingApprovals(): {
  leave: number;
  offers: number;
  swaps: number;
  timesheets: number;
  total: number;
} {
  const leave = countSql("SELECT COUNT(*) AS count FROM leave_requests WHERE status = 'pending'");
  const offers = countSql("SELECT COUNT(*) AS count FROM shift_offers WHERE status = 'accepted'");
  const swaps = countSql("SELECT COUNT(*) AS count FROM shift_swaps WHERE status = 'accepted'");
  const timesheets = countSql(
    "SELECT COUNT(*) AS count FROM timesheet_entries WHERE status = 'pending'",
  );
  return { leave, offers, swaps, timesheets, total: leave + offers + swaps + timesheets };
}

export function expectedEmployeeDashboard(userId: number | string): {
  week: { scheduledMinutes: number; workedMinutes: number };
  pendingActions: {
    timesheets: number;
    leave: number;
    offers: number;
    swaps: number;
    notifications: number;
    total: number;
  };
} {
  const id = Number(userId);
  const today = sydneyToday();
  const weekStart = weekStartOf(today);
  const weekEnd = addDays(weekStart, 6);
  const shifts = queryAll(
    `SELECT start_time, end_time, break_minutes
       FROM shifts
      WHERE status = 'published' AND employee_id = ? AND work_date >= ? AND work_date <= ?`,
    id,
    weekStart,
    weekEnd,
  );
  let scheduledMinutes = 0;
  for (const row of shifts) {
    scheduledMinutes += Math.max(
      0,
      shiftSpanMinutes(String(row.start_time), String(row.end_time)) -
        Number(row.break_minutes ?? 0),
    );
  }
  const worked = queryOne(
    `SELECT COALESCE(SUM(payable_minutes), 0) AS minutes
       FROM timesheet_entries
      WHERE employee_id = ? AND work_date >= ? AND work_date <= ?
        AND status IN ('pending', 'approved')`,
    id,
    weekStart,
    weekEnd,
  );
  const workedMinutes = Number(worked?.minutes ?? 0);
  const timesheets = countSql(
    "SELECT COUNT(*) AS count FROM timesheet_entries WHERE employee_id = ? AND status = 'pending'",
    id,
  );
  const leave = countSql(
    "SELECT COUNT(*) AS count FROM leave_requests WHERE employee_id = ? AND status = 'pending'",
    id,
  );
  const offers = countSql(
    `SELECT COUNT(*) AS count FROM shift_offers
      WHERE (original_employee_id = ? OR target_employee_id = ?)
        AND status IN ('pending', 'accepted')`,
    id,
    id,
  );
  const swaps = countSql(
    `SELECT COUNT(*) AS count FROM shift_swaps
      WHERE (requester_id = ? OR target_employee_id = ?)
        AND status IN ('pending', 'accepted')`,
    id,
    id,
  );
  const notifications = countSql(
    "SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL",
    id,
  );
  return {
    week: { scheduledMinutes, workedMinutes },
    pendingActions: {
      timesheets,
      leave,
      offers,
      swaps,
      notifications,
      total: timesheets + leave + offers + swaps + notifications,
    },
  };
}
