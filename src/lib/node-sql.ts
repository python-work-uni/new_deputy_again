// Local Node adapter backed by node:sqlite. Node-only: never import this
// module on the Cloudflare Worker request path (vite aliases ./db to
// src/lib/db-worker.ts for Worker builds).

import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { SqlDatabase, SqlRunResult, SqlStatement, SqlValue } from "./sql";

type NodeBindValue = string | number | bigint | null | Uint8Array;

function toNodeValue(value: SqlValue): NodeBindValue {
  return value;
}

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : 0;
}

class NodeSqlStatement implements SqlStatement {
  private readonly database: NodeSqlDatabase;
  readonly sql: string;
  readonly values: SqlValue[];

  constructor(database: NodeSqlDatabase, sql: string, values: SqlValue[] = []) {
    this.database = database;
    this.sql = sql;
    this.values = values;
  }

  getDatabase(): NodeSqlDatabase {
    return this.database;
  }

  bind(...values: SqlValue[]): SqlStatement {
    return new NodeSqlStatement(this.database, this.sql, values.map(toNodeValue));
  }

  async first<T = Record<string, unknown>>(): Promise<T | null> {
    const statement = this.database.raw.prepare(this.sql);
    const row = statement.get(...this.values) as T | undefined;
    return row === undefined ? null : ({ ...row } as T);
  }

  async all<T = Record<string, unknown>>(): Promise<T[]> {
    const statement = this.database.raw.prepare(this.sql);
    return (statement.all(...this.values) as T[]).map((row) => ({ ...row }) as T);
  }

  async run(): Promise<SqlRunResult> {
    return this.database.runPrepared(this.sql, this.values);
  }
}

class NodeSqlDatabase implements SqlDatabase {
  readonly raw: DatabaseSync;

  constructor(dbPath: string) {
    const parent = path.dirname(dbPath);
    if (parent && parent !== ".") {
      fs.mkdirSync(parent, { recursive: true });
    }
    this.raw = new DatabaseSync(dbPath);
    this.raw.exec("PRAGMA foreign_keys = ON;");
  }

  prepare(sql: string): SqlStatement {
    return new NodeSqlStatement(this, sql);
  }

  runPrepared(sql: string, values: SqlValue[]): SqlRunResult {
    const statement = this.raw.prepare(sql);
    const result = statement.run(...values);
    return {
      success: true,
      changes: toNumber(result.changes),
      lastInsertRowid: toNumber(result.lastInsertRowid),
    };
  }

  async batch(statements: SqlStatement[]): Promise<SqlRunResult[]> {
    if (statements.length === 0) return [];
    const prepared = statements.map((statement) => {
      if (!(statement instanceof NodeSqlStatement) || statement.getDatabase() !== this) {
        throw new Error("Node batch requires statements created by the same Node SQL adapter");
      }
      return statement;
    });
    this.raw.exec("BEGIN IMMEDIATE");
    try {
      const results: SqlRunResult[] = [];
      for (const statement of prepared) {
        results.push(this.runPrepared(statement.sql, statement.values));
      }
      this.raw.exec("COMMIT");
      return results;
    } catch (error) {
      try {
        this.raw.exec("ROLLBACK");
      } catch {
        // Ignore rollback errors when the transaction already aborted.
      }
      throw error;
    }
  }

  close(): void {
    try {
      this.raw.close();
    } catch {
      // Connection already closed.
    }
  }
}

export function createNodeSqlDatabase(dbPath: string): SqlDatabase {
  return new NodeSqlDatabase(dbPath);
}

export function closeNodeSqlDatabase(db: SqlDatabase): void {
  if (db instanceof NodeSqlDatabase) {
    db.close();
  }
}
