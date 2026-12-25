import { getDb } from "./db";
import { ApiError } from "./errors";
import type { NotificationRecord } from "./rostering-types";
import type { SqlDatabase, SqlStatement } from "./sql";

type Row = Record<string, unknown>;

function mapNotificationRow(row: Row): NotificationRecord {
  return {
    id: Number(row.id),
    type: String(row.type),
    title: String(row.title),
    body: String(row.body),
    entityType: row.entity_type === null || row.entity_type === undefined ? null : String(row.entity_type),
    entityId: row.entity_id === null || row.entity_id === undefined ? null : Number(row.entity_id),
    readAt: row.read_at === null || row.read_at === undefined ? null : String(row.read_at),
    createdAt: String(row.created_at),
  };
}

export interface NotificationInput {
  userId: number;
  type: string;
  title: string;
  body: string;
  entityType?: string | null;
  entityId?: number | null;
}

/** Build a parameterised notification insert statement for atomic batches. */
export function notificationStatement(db: SqlDatabase, input: NotificationInput): SqlStatement {
  return db
    .prepare(
      `INSERT INTO notifications (user_id, type, title, body, entity_type, entity_id, read_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`,
    )
    .bind(
      input.userId,
      input.type,
      input.title,
      input.body,
      input.entityType ?? null,
      input.entityId ?? null,
      new Date().toISOString(),
    );
}

export async function createNotification(input: NotificationInput): Promise<void> {
  const db = await getDb();
  await notificationStatement(db, input).run();
}

export async function listNotifications(
  userId: number,
  opts: { unreadOnly?: boolean } = {},
): Promise<{ notifications: NotificationRecord[]; unreadCount: number }> {
  const db = await getDb();
  const rows = await db
    .prepare(
      `SELECT id, type, title, body, entity_type, entity_id, read_at, created_at
       FROM notifications
       WHERE user_id = ? ${opts.unreadOnly ? "AND read_at IS NULL" : ""}
       ORDER BY created_at DESC, id DESC`,
    )
    .bind(userId)
    .all<Row>();
  const countRow = await db
    .prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL")
    .bind(userId)
    .first<Row>();
  return {
    notifications: rows.map(mapNotificationRow),
    unreadCount: Number(countRow?.count ?? 0),
  };
}

export async function getUnreadNotificationCount(userId: number): Promise<number> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL")
    .bind(userId)
    .first<Row>();
  return Number(row?.count ?? 0);
}

export async function markNotificationRead(
  notificationId: number,
  userId: number,
): Promise<{ notification: NotificationRecord; unreadCount: number }> {
  const db = await getDb();
  const existing = await db
    .prepare(
      `SELECT id, user_id, type, title, body, entity_type, entity_id, read_at, created_at
       FROM notifications WHERE id = ?`,
    )
    .bind(notificationId)
    .first<Row>();
  if (!existing || Number(existing.user_id) !== userId) {
    throw new ApiError(404, "Notification not found");
  }
  if (existing.read_at === null || existing.read_at === undefined) {
    await db
      .prepare("UPDATE notifications SET read_at = ? WHERE id = ? AND read_at IS NULL")
      .bind(new Date().toISOString(), notificationId)
      .run();
  }
  const updated = await db
    .prepare(
      `SELECT id, type, title, body, entity_type, entity_id, read_at, created_at
       FROM notifications WHERE id = ?`,
    )
    .bind(notificationId)
    .first<Row>();
  return {
    notification: mapNotificationRow(updated!),
    unreadCount: await getUnreadNotificationCount(userId),
  };
}

export async function markAllNotificationsRead(userId: number): Promise<{ unreadCount: number }> {
  const db = await getDb();
  await db
    .prepare("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL")
    .bind(new Date().toISOString(), userId)
    .run();
  return { unreadCount: await getUnreadNotificationCount(userId) };
}
