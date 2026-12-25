import {
  createD1SqlDatabase,
  type D1DatabaseLike,
  type SqlDatabase,
  type SqlValue,
} from "../src/lib/sql";

const CLOUDFLARE_API_BASE = "https://api.cloudflare.com/client/v4";

interface CloudflareEnvelope<T> {
  success?: boolean;
  result?: T;
  errors?: Array<{ code?: number; message?: string }>;
}

interface D1QueryResult {
  results?: unknown[];
  success?: boolean;
  meta?: {
    changes?: number;
    last_row_id?: number;
  };
}

interface RemoteStatementLike {
  bind(...values: unknown[]): RemoteStatementLike;
  first<T = unknown>(): Promise<T | null>;
  all<T = unknown>(): Promise<{ success: boolean; results: T[]; meta?: Record<string, unknown> }>;
  run(): Promise<{ success: boolean; meta?: Record<string, unknown> }>;
}

interface RemoteD1BatchEntry {
  sql: string;
  params: unknown[];
}

function requireRemoteEnv(): { accountId: string; apiToken: string } {
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  if (!apiToken || !accountId) {
    throw new Error(
      "Remote D1 operations require CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID environment variables",
    );
  }
  return { accountId, apiToken };
}

function apiErrorMessage(envelope: CloudflareEnvelope<unknown>): string {
  const first = envelope.errors?.[0];
  if (first && typeof first.message === "string" && first.message.length > 0) {
    return first.message.slice(0, 200);
  }
  return "Cloudflare API request failed";
}

async function cloudflareJson<T>(
  url: string,
  apiToken: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${apiToken}`,
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new Error("Cloudflare API request failed due to a network error");
  }
  let envelope: CloudflareEnvelope<T>;
  try {
    envelope = (await response.json()) as CloudflareEnvelope<T>;
  } catch {
    throw new Error(`Cloudflare API returned a non-JSON response (HTTP ${response.status})`);
  }
  if (!response.ok || envelope.success !== true) {
    throw new Error(apiErrorMessage(envelope));
  }
  return envelope.result as T;
}

async function resolveDatabaseId(accountId: string, apiToken: string, name: string): Promise<string> {
  const url = `${CLOUDFLARE_API_BASE}/accounts/${encodeURIComponent(accountId)}/d1/database?name=${encodeURIComponent(name)}`;
  const result = await cloudflareJson<Array<{ uuid?: string; name?: string }>>(url, apiToken);
  const databases = Array.isArray(result) ? result : [];
  const match = databases.find((database) => database.name === name && typeof database.uuid === "string");
  if (!match?.uuid) {
    throw new Error(`Cloudflare D1 database "${name}" was not found in the configured account`);
  }
  return match.uuid;
}

function normalizeRemoteValue(value: unknown): unknown {
  if (typeof value === "bigint") return Number(value);
  if (value instanceof Uint8Array) return Array.from(value);
  return value;
}

class RemoteD1Statement implements RemoteStatementLike {
  private readonly client: RemoteD1Client;
  private readonly sql: string;
  private readonly values: unknown[];

  constructor(client: RemoteD1Client, sql: string, values: unknown[] = []) {
    this.client = client;
    this.sql = sql;
    this.values = values;
  }

  bind(...values: unknown[]): RemoteStatementLike {
    return new RemoteD1Statement(this.client, this.sql, values);
  }

  belongsTo(client: RemoteD1Client): boolean {
    return this.client === client;
  }

  toBatchEntry(): RemoteD1BatchEntry {
    return {
      sql: this.sql,
      params: this.values.map(normalizeRemoteValue),
    };
  }

  async first<T = unknown>(): Promise<T | null> {
    const result = await this.client.query(this.sql, this.values);
    const rows = Array.isArray(result.results) ? result.results : [];
    return (rows[0] as T | undefined) ?? null;
  }

  async all<T = unknown>(): Promise<{ success: boolean; results: T[]; meta?: Record<string, unknown> }> {
    const result = await this.client.query(this.sql, this.values);
    return {
      success: true,
      results: (Array.isArray(result.results) ? result.results : []) as T[],
      meta: result.meta as Record<string, unknown> | undefined,
    };
  }

  async run(): Promise<{ success: boolean; meta?: Record<string, unknown> }> {
    const result = await this.client.query(this.sql, this.values);
    return {
      success: true,
      meta: result.meta as Record<string, unknown> | undefined,
    };
  }
}

class RemoteD1Client {
  private readonly accountId: string;
  private readonly apiToken: string;
  private readonly databaseId: string;

  constructor(accountId: string, apiToken: string, databaseId: string) {
    this.accountId = accountId;
    this.apiToken = apiToken;
    this.databaseId = databaseId;
  }

  prepare(sql: string): RemoteStatementLike {
    return new RemoteD1Statement(this, sql);
  }

  async batch(statements: RemoteStatementLike[]): Promise<Array<{ success: boolean; meta?: Record<string, unknown> }>> {
    if (statements.length === 0) return [];
    const entries = statements.map((statement) => {
      if (!(statement instanceof RemoteD1Statement) || !statement.belongsTo(this)) {
        throw new Error("Remote D1 batch requires statements created by the same remote D1 adapter");
      }
      return statement.toBatchEntry();
    });
    // Cloudflare D1's REST /query endpoint accepts a single `{ batch: [...] }`
    // request and executes the statements as one atomic SQL batch, rolling back
    // every statement if any of them fails.
    const results = await this.queryBatch(entries);
    if (!Array.isArray(results) || results.length !== entries.length) {
      throw new Error("Cloudflare D1 batch returned an unexpected result count");
    }
    if (results.some((result) => result?.success === false)) {
      throw new Error("Cloudflare D1 batch statement failed");
    }
    return results.map((result) => ({
      success: true,
      meta: result?.meta as Record<string, unknown> | undefined,
    }));
  }

  async query(sql: string, values: unknown[]): Promise<D1QueryResult> {
    const result = await this.queryRequest({
      sql,
      params: values.map(normalizeRemoteValue),
    });
    if (Array.isArray(result)) return result[0] ?? {};
    return result ?? {};
  }

  private async queryBatch(entries: RemoteD1BatchEntry[]): Promise<D1QueryResult[]> {
    const result = await this.queryRequest({ batch: entries });
    if (!Array.isArray(result)) {
      throw new Error("Cloudflare D1 batch returned an unexpected response");
    }
    return result;
  }

  private async queryRequest(
    body: { sql: string; params: unknown[] } | { batch: RemoteD1BatchEntry[] },
  ): Promise<D1QueryResult | D1QueryResult[]> {
    const url = `${CLOUDFLARE_API_BASE}/accounts/${encodeURIComponent(this.accountId)}/d1/database/${encodeURIComponent(this.databaseId)}/query`;
    const result = await cloudflareJson<D1QueryResult | D1QueryResult[]>(url, this.apiToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (result === null || result === undefined) return [];
    return result;
  }
}

export async function withRemoteD1Database<T>(
  callback: (db: SqlDatabase) => Promise<T>,
): Promise<T> {
  const { accountId, apiToken } = requireRemoteEnv();
  const databaseId = await resolveDatabaseId(accountId, apiToken, "harbourline");
  const binding = new RemoteD1Client(accountId, apiToken, databaseId);
  return callback(createD1SqlDatabase(binding as unknown as D1DatabaseLike));
}

export type { SqlValue };
