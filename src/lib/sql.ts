// Platform-neutral async SQL interface shared by the local Node adapter and
// the Cloudflare D1 adapter. This module stays free of platform APIs so both
// runtimes can import it safely.

export type SqlValue = string | number | bigint | null | Uint8Array;

export interface SqlRunResult {
  success: boolean;
  changes: number;
  lastInsertRowid: number;
}

export interface SqlStatement {
  bind(...values: SqlValue[]): SqlStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<T[]>;
  run(): Promise<SqlRunResult>;
}

export interface SqlDatabase {
  prepare(sql: string): SqlStatement;
  batch(statements: SqlStatement[]): Promise<SqlRunResult[]>;
}

interface D1RunMeta {
  changes?: number | bigint;
  last_row_id?: number | bigint;
  last_rowid?: number | bigint;
}

interface D1ResultLike {
  success?: boolean;
  results?: unknown[];
  meta?: D1RunMeta;
  changes?: number | bigint;
  last_row_id?: number | bigint;
}

interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = unknown>(column?: string): Promise<T | null>;
  all<T = unknown>(): Promise<D1ResultLike | T[]>;
  run(): Promise<D1ResultLike>;
}

export interface D1DatabaseLike {
  prepare(sql: string): D1PreparedStatementLike;
  batch(statements: D1PreparedStatementLike[]): Promise<D1ResultLike[]>;
}

function normalizeRun(result: D1ResultLike | null | undefined): SqlRunResult {
  const changesRaw = result?.meta?.changes ?? result?.changes ?? 0;
  const lastRaw =
    result?.meta?.last_row_id ?? result?.meta?.last_rowid ?? result?.last_row_id ?? 0;
  const changes = Number(changesRaw);
  const lastInsertRowid = Number(lastRaw);
  return {
    success: result?.success !== false,
    changes: Number.isFinite(changes) && changes >= 0 ? Math.trunc(changes) : 0,
    lastInsertRowid: Number.isFinite(lastInsertRowid) ? Math.trunc(lastInsertRowid) : 0,
  };
}

class D1SqlStatement implements SqlStatement {
  readonly raw: D1PreparedStatementLike;

  constructor(raw: D1PreparedStatementLike) {
    this.raw = raw;
  }

  bind(...values: SqlValue[]): SqlStatement {
    return new D1SqlStatement(this.raw.bind(...values));
  }

  async first<T = Record<string, unknown>>(): Promise<T | null> {
    const row = await this.raw.first<T>();
    return (row ?? null) as T | null;
  }

  async all<T = Record<string, unknown>>(): Promise<T[]> {
    const result = await this.raw.all<T>();
    if (Array.isArray(result)) return result;
    if (result && Array.isArray(result.results)) return result.results as T[];
    return [];
  }

  async run(): Promise<SqlRunResult> {
    const result = await this.raw.run();
    return normalizeRun(result);
  }
}

class D1SqlDatabase implements SqlDatabase {
  private readonly d1: D1DatabaseLike;

  constructor(d1: D1DatabaseLike) {
    this.d1 = d1;
  }

  prepare(sql: string): SqlStatement {
    return new D1SqlStatement(this.d1.prepare(sql));
  }

  async batch(statements: SqlStatement[]): Promise<SqlRunResult[]> {
    if (statements.length === 0) return [];
    const rawStatements = statements.map((statement) => {
      if (!(statement instanceof D1SqlStatement)) {
        throw new Error("D1 batch requires statements created by the D1 adapter");
      }
      return statement.raw;
    });
    const results = await this.d1.batch(rawStatements);
    return results.map((result) => normalizeRun(result));
  }
}

export function createD1SqlDatabase(d1Binding: D1DatabaseLike): SqlDatabase {
  if (!d1Binding || typeof d1Binding.prepare !== "function" || typeof d1Binding.batch !== "function") {
    throw new Error("A Cloudflare D1 binding with prepare() and batch() is required");
  }
  return new D1SqlDatabase(d1Binding);
}
