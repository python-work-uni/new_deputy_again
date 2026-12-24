/* eslint-disable @typescript-eslint/no-explicit-any */
import { DatabaseSync } from "node:sqlite";
import { E2E_DB_PATH } from "./env";

export type Row = Record<string, any>;

export function withDb<T>(fn: (db: DatabaseSync) => T): T {
  const db = new DatabaseSync(E2E_DB_PATH);
  try {
    return fn(db);
  } finally {
    db.close();
  }
}

export function queryAll(sql: string, ...params: any[]): Row[] {
  return withDb((db) => db.prepare(sql).all(...params) as Row[]);
}

export function queryOne(sql: string, ...params: any[]): Row | undefined {
  return withDb((db) => db.prepare(sql).get(...params) as Row | undefined);
}

export function execSql(sql: string, ...params: any[]): void {
  withDb((db) => {
    db.prepare(sql).run(...params);
  });
}

export function tableColumns(table: string): string[] {
  return withDb((db) =>
    (db.prepare(`PRAGMA table_info(${table})`).all() as Row[]).map((r) => String(r.name)),
  );
}

export function getUsers(): Row[] {
  return queryAll("SELECT * FROM users ORDER BY email");
}

export function getUserByEmail(email: string): Row | undefined {
  return queryOne("SELECT * FROM users WHERE lower(email) = lower(?)", email);
}

export function getSessions(): Row[] {
  return queryAll("SELECT * FROM sessions");
}

export function findColumn(table: string, pattern: RegExp): string | undefined {
  return tableColumns(table).find((c) => pattern.test(c));
}
