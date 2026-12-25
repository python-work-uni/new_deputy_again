import type { SQLOutputValue } from "node:sqlite";
import { getDb } from "./db";
import { ApiError } from "./errors";
import type { NotificationRecord } from "./rostering-types";

type Row = Record<string, SQLOutputValue>;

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

export function createNotification(input: {
  userId: number;
  type: string;
  title: string;
  body: string;
  entityType?: string | null;
  entityId?: number | null;
}): void {
  getDb()
    .prepare(
      `INSERT INTO notifications (user_id, type, title, body, entity_type, entity_id, read_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`,
    )
    .run(
      input.userId,
      input.type,
      input.title,
      input.body,
      input.entityType ?? null,
      input.entityId ?? null,
      new Date().toISOString(),
    );
}

export function listNotifications(
  userId: number,
  opts: { unreadOnly?: boolean } = {},
): { notifications: NotificationRecord[]; unreadCount: number } {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, type, title, body, entity_type, entity_id, read_at, created_at
       FROM notifications
       WHERE user_id = ? ${opts.unreadOnly ? "AND read_at IS NULL" : ""}
       ORDER BY created_at DESC, id DESC`,
    )
    .all(userId) as Row[];
  const countRow = db
    .prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL")
    .get(userId) as Row;
  return {
    notifications: rows.map(mapNotificationRow),
    unreadCount: Number(countRow.count),
  };
}

export function getUnreadNotificationCount(userId: number): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL")
    .get(userId) as Row;
  return Number(row.count);
}

export function markNotificationRead(
  notificationId: number,
  userId: number,
): { notification: NotificationRecord; unreadCount: number } {
  const db = getDb();
  const existing = db
    .prepare(
      `SELECT id, user_id, type, title, body, entity_type, entity_id, read_at, created_at
       FROM notifications WHERE id = ?`,
    )
    .get(notificationId) as Row | undefined;
  if (!existing || Number(existing.user_id) !== userId) {
    throw new ApiError(404, "Notification not found");
  }
  if (existing.read_at === null || existing.read_at === undefined) {
    db.prepare("UPDATE notifications SET read_at = ? WHERE id = ? AND read_at IS NULL").run(
      new Date().toISOString(),
      notificationId,
    );
  }
  const updated = db
    .prepare(
      `SELECT id, type, title, body, entity_type, entity_id, read_at, created_at
       FROM notifications WHERE id = ?`,
    )
    .get(notificationId) as Row;
  return {
    notification: mapNotificationRow(updated),
    unreadCount: getUnreadNotificationCount(userId),
  };
}

export function markAllNotificationsRead(userId: number): { unreadCount: number } {
  getDb()
    .prepare("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL")
    .run(new Date().toISOString(), userId);
  return { unreadCount: getUnreadNotificationCount(userId) };
}
