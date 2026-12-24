import { test, expect } from "@playwright/test";
import { BASE_URL, SEED_MANAGER_EMAIL, SEED_PASSWORD } from "./support/env";
import { newClient, loginClient } from "./support/http";
import { expectJsonContent } from "./support/assertions";

// AC-8: PWA manifest/icons reachable unauthenticated with valid dimensions,
// /sw.js at root scope with shell precache/offline fallback and client
// registration in the production build, no console errors.

const TASTE_COLOURS = new Set([
  "#ffffff",
  "#f9f9fb",
  "#f3f2fb",
  "#1e163c",
  "#3d1cba",
  "#d2f8d9",
  "#1f9d3a",
  "#ba4993",
  "#af1105",
  "#d8d8d8",
  "#6c6a72",
  "#f3f2f7",
  "#1e163b",
  "#6c6b72",
  "#3e1cb9",
  "#ece3ff",
  "#d8eddc",
  "#0c8527",
  "#31a46d",
  "#f4faf6",
  "#d6aa41",
  "#fffaea",
]);

function pngSize(bytes: Uint8Array): { width: number; height: number } | null {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24) return null;
  for (let i = 0; i < signature.length; i += 1) {
    if (bytes[i] !== signature[i]) return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

function declaredSizes(sizes: string): Array<{ width: number; height: number }> {
  return sizes
    .trim()
    .split(/\s+/)
    .map((token) => /^(\d+)x(\d+)$/i.exec(token))
    .filter((m): m is RegExpExecArray => Boolean(m))
    .map((m) => ({ width: Number(m[1]), height: Number(m[2]) }));
}

async function fetchBinary(url: string): Promise<{ status: number; contentType: string; bytes: Uint8Array }> {
  const res = await fetch(url, { redirect: "manual" });
  const bytes = new Uint8Array(await res.arrayBuffer());
  return { status: res.status, contentType: res.headers.get("content-type") ?? "", bytes };
}

test("AC-8: manifest and 192/512/maskable icons are valid PNGs reachable without authentication", async () => {
  const client = newClient();
  const manifestRes = await client.get("/manifest.webmanifest");
  expect(manifestRes.status, "GET /manifest.webmanifest must be public 200").toBe(200);
  const manifest = expectJsonContent(manifestRes, 200);

  expect(String(manifest.name).toLowerCase()).toContain("harbourline");
  expect(typeof manifest.short_name).toBe("string");
  expect(manifest.short_name.trim().length).toBeGreaterThan(0);
  expect(["/", "/home"]).toContain(manifest.start_url);
  expect(manifest.display).toBe("standalone");
  for (const key of ["theme_color", "background_color"] as const) {
    expect(String(manifest[key] ?? ""), `${key} must be a taste hex colour`).toMatch(/^#[0-9a-f]{6}$/i);
    expect(TASTE_COLOURS.has(String(manifest[key]).toLowerCase()), `${key} ${manifest[key]} must come from the taste palette`).toBe(true);
  }
  expect(Array.isArray(manifest.icons), "manifest.icons must be an array").toBe(true);
  const icons = manifest.icons as Array<{ src: string; sizes: string; type?: string; purpose?: string }>;
  expect(icons.length).toBeGreaterThanOrEqual(3);

  const declared = icons.flatMap((icon) =>
    declaredSizes(String(icon.sizes ?? "")).map((size) => ({ icon, size })),
  );
  expect(declared.some(({ size }) => size.width === 192 && size.height === 192), "manifest must declare a 192x192 icon").toBe(true);
  expect(declared.some(({ size }) => size.width === 512 && size.height === 512), "manifest must declare a 512x512 icon").toBe(true);
  const maskable = icons.find((icon) => String(icon.purpose ?? "").toLowerCase().includes("maskable"));
  expect(maskable, "manifest must declare at least one maskable icon").toBeTruthy();
  expect(declaredSizes(String(maskable!.sizes ?? "")).length).toBeGreaterThan(0);

  for (const icon of icons) {
    const iconUrl = new URL(icon.src, BASE_URL).toString();
    const fetched = await fetchBinary(iconUrl);
    expect(fetched.status, `icon ${icon.src} must be reachable without auth`).toBe(200);
    expect(fetched.contentType, `icon ${icon.src} content-type`).toMatch(/image\/png/i);
    const size = pngSize(fetched.bytes);
    expect(size, `icon ${icon.src} must be a valid PNG`).not.toBeNull();
    const sizes = declaredSizes(String(icon.sizes ?? ""));
    expect(
      sizes.some((s) => s.width === size!.width && s.height === size!.height),
      `icon ${icon.src} actual PNG ${size!.width}x${size!.height} must match declared sizes "${icon.sizes}"`,
    ).toBe(true);
  }
});

test("AC-8: login/home HTML link the manifest, theme-color, viewport and apple-touch-icon; /sw.js is public root-scope JS with shell precache/offline fallback", async () => {
  const client = newClient();
  for (const [label, path, cookies] of [
    ["login", "/login", false],
    ["home", "/home", true],
  ] as const) {
    let pageClient = client;
    if (cookies) {
      pageClient = await loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
    }
    const res = await pageClient.get(path);
    expect(res.status, `${label} page status`).toBe(200);
    expect(res.headers.get("content-type") ?? "").toMatch(/text\/html/i);
    const html = res.text;
    const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
    const manifestTag = linkTags.find((tag) => /\brel=["']manifest["']/i.test(tag));
    expect(manifestTag, `${label} page must include <link rel="manifest">`).toBeTruthy();
    const hrefMatch = /href=["']([^"']+)["']/i.exec(manifestTag!);
    expect(hrefMatch, "manifest link needs href").toBeTruthy();
    const manifestPath = new URL(hrefMatch![1], BASE_URL).pathname;
    const manifestRes = await newClient().get(manifestPath);
    expect(manifestRes.status, `${label} manifest href ${manifestPath} must resolve unauthenticated`).toBe(200);
    expectJsonContent(manifestRes, 200);
    expect(html, `${label} page must expose meta theme-color`).toMatch(
      /<meta\b[^>]*name=["']theme-color["'][^>]*>/i,
    );
    expect(html, `${label} page must expose meta viewport`).toMatch(
      /<meta\b[^>]*name=["']viewport["'][^>]*>/i,
    );
    const appleTouch = linkTags.find((tag) => /\brel=["']apple-touch-icon["']/i.test(tag));
    expect(appleTouch, `${label} page must include apple-touch-icon link`).toBeTruthy();
  }

  const swRes = await newClient().get("/sw.js");
  expect(swRes.status, "GET /sw.js must be public at root scope (200)").toBe(200);
  expect(swRes.headers.get("content-type") ?? "").toMatch(/javascript|ecmascript/i);
  const sw = swRes.text;
  expect(sw).toMatch(/addEventListener\(\s*["']install["']/);
  expect(sw).toMatch(/addEventListener\(\s*["']activate["']/);
  expect(sw).toMatch(/addEventListener\(\s*["']fetch["']/);
  expect(sw).toMatch(/skipWaiting\s*\(/);
  expect(sw).toMatch(/clients\.claim\s*\(/);
  expect(sw.toLowerCase()).toMatch(/caches/);
  expect(sw.toLowerCase()).toContain("manifest");
  expect(sw.toLowerCase()).toMatch(/offline/);
  expect(sw.toLowerCase()).toMatch(/icon|\.png|\.svg/);

  const offlinePathMatch = /["'`](\/[^"'`\s,]*offline[^"'`\s,]*)["'`]/i.exec(sw);
  const offlineCandidates = offlinePathMatch
    ? [offlinePathMatch[1]]
    : ["/offline", "/offline.html"];
  let offlineOk = false;
  for (const candidate of offlineCandidates) {
    const res = await newClient().get(candidate);
    if (res.status === 200 && /text\/html/i.test(res.headers.get("content-type") ?? "")) {
      offlineOk = true;
      break;
    }
  }
  expect(offlineOk, `offline fallback asset (${offlineCandidates.join(", ")}) must be public 200 HTML`).toBe(true);
});

test("AC-8: production app registers /sw.js at scope / and precaches shell assets without console errors", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("pageerror", (error) => consoleErrors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto("/login");
  const registration = await page.evaluate(async (): Promise<{
    ok: boolean;
    reason?: string;
    scope?: string;
    scriptURL?: string;
  }> => {
    if (!("serviceWorker" in navigator)) return { ok: false, reason: "serviceWorker unsupported" };
    try {
      const ready = navigator.serviceWorker.ready;
      const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 15_000));
      const reg = await Promise.race([ready, timeout]);
      if (!reg) return { ok: false, reason: "timed out waiting for navigator.serviceWorker.ready" };
      const worker = reg.active ?? reg.installing ?? reg.waiting;
      return {
        ok: true,
        scope: reg.scope,
        scriptURL: worker?.scriptURL ?? "",
      };
    } catch (error) {
      return { ok: false, reason: String(error) };
    }
  });
  expect(registration.ok, `service worker registration failed: ${registration.reason}`).toBe(true);
  expect(new URL(registration.scope!).pathname, "service worker scope must be /").toBe("/");
  expect(new URL(registration.scriptURL!).pathname, "registered script must be /sw.js").toBe("/sw.js");

  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    const paths: string[] = [];
    for (const name of names) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        paths.push(new URL(request.url).pathname);
      }
    }
    return { names, paths };
  });
  expect(cached.names.length, "service worker must create at least one cache").toBeGreaterThan(0);
  const joined = cached.paths.join("\n");
  expect(joined, "shell precache must include an offline fallback asset").toMatch(/offline/i);
  expect(joined, "shell precache must include the manifest").toMatch(/manifest/i);
  expect(joined, "shell precache must include at least one icon").toMatch(/\.(png|svg|ico)/i);
  expect(consoleErrors, "app must load/register the service worker without console errors").toEqual([]);
});
