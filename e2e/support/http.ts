/* eslint-disable @typescript-eslint/no-explicit-any */
import { BASE_URL } from "./env";

export interface RequestOptions {
  data?: unknown;
  headers?: Record<string, string>;
  /** Explicit Cookie header value. `null` sends no Cookie header. Omit to use the client's cookie jar. */
  cookie?: string | null;
  redirect?: RequestRedirect;
}

export interface ApiResponse {
  status: number;
  headers: Headers;
  setCookies: string[];
  text: string;
  location: string | null;
  json<T = any>(): T | null;
}

function parseSetCookie(header: string): { name: string; value: string; expired: boolean } | null {
  const [pair, ...attrs] = header.split(";").map((part) => part.trim());
  const eq = pair.indexOf("=");
  if (eq <= 0) return null;
  const name = pair.slice(0, eq).trim();
  const value = pair.slice(eq + 1).trim();
  let expired = value === "";
  for (const attr of attrs) {
    const lower = attr.toLowerCase();
    if (lower === "max-age=0" || lower.startsWith("max-age=-")) expired = true;
    if (lower.startsWith("expires=")) {
      const when = Date.parse(attr.slice("expires=".length));
      if (Number.isFinite(when) && when <= Date.now()) expired = true;
    }
  }
  return { name, value, expired };
}

export class HttpClient {
  readonly baseURL: string;
  readonly cookies = new Map<string, string>();

  constructor(baseURL = BASE_URL) {
    this.baseURL = baseURL;
  }

  cookieHeader(): string {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  cookie(name: string): string | undefined {
    return this.cookies.get(name);
  }

  clearCookies(): void {
    this.cookies.clear();
  }

  private storeSetCookies(res: Response): string[] {
    const headersWithGetSetCookie = res.headers as Headers & { getSetCookie?: () => string[] };
    const setCookies =
      typeof headersWithGetSetCookie.getSetCookie === "function"
        ? headersWithGetSetCookie.getSetCookie()
        : res.headers.get("set-cookie")
          ? [res.headers.get("set-cookie") as string]
          : [];
    for (const raw of setCookies) {
      const parsed = parseSetCookie(raw);
      if (!parsed) continue;
      if (parsed.expired) this.cookies.delete(parsed.name);
      else this.cookies.set(parsed.name, parsed.value);
    }
    return setCookies;
  }

  async request(method: string, path: string, opts: RequestOptions = {}): Promise<ApiResponse> {
    const headers: Record<string, string> = { accept: "application/json", ...(opts.headers ?? {}) };
    let body: string | undefined;
    if (opts.data !== undefined) {
      if (!Object.keys(headers).some((k) => k.toLowerCase() === "content-type")) {
        headers["content-type"] = "application/json";
      }
      body = typeof opts.data === "string" ? opts.data : JSON.stringify(opts.data);
    }
    const useJar = opts.cookie === undefined;
    if (opts.cookie !== null) {
      const cookie = useJar ? this.cookieHeader() : opts.cookie;
      if (cookie) headers.cookie = cookie;
    }
    const res = await fetch(`${this.baseURL}${path}`, {
      method,
      headers,
      body,
      redirect: opts.redirect ?? "manual",
    });
    const setCookies = useJar ? this.storeSetCookies(res) : [];
    const text = await res.text();
    return {
      status: res.status,
      headers: res.headers,
      setCookies,
      text,
      location: res.headers.get("location"),
      json<T = any>(): T | null {
        try {
          return JSON.parse(text) as T;
        } catch {
          return null;
        }
      },
    };
  }

  get(path: string, opts: RequestOptions = {}): Promise<ApiResponse> {
    return this.request("GET", path, opts);
  }

  post(path: string, opts: RequestOptions = {}): Promise<ApiResponse> {
    return this.request("POST", path, opts);
  }

  patch(path: string, opts: RequestOptions = {}): Promise<ApiResponse> {
    return this.request("PATCH", path, opts);
  }

  delete(path: string, opts: RequestOptions = {}): Promise<ApiResponse> {
    return this.request("DELETE", path, opts);
  }

  put(path: string, opts: RequestOptions = {}): Promise<ApiResponse> {
    return this.request("PUT", path, opts);
  }

  login(email: string, password: string): Promise<ApiResponse> {
    return this.post("/api/auth/login", { data: { email, password } });
  }
}

export function newClient(): HttpClient {
  return new HttpClient();
}

export async function loginClient(email: string, password: string): Promise<HttpClient> {
  const client = new HttpClient();
  const res = await client.login(email, password);
  if (res.status !== 200) {
    throw new Error(`Expected login for ${email} to return 200, got ${res.status}: ${res.text}`);
  }
  return client;
}
