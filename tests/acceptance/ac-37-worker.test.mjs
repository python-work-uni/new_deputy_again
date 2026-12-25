import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import {
  assertScript,
  cleanupDir,
  packageScripts,
  readJson,
  readText,
  repoRoot,
} from "./helpers.mjs";
import {
  assertNoLiteralSecrets,
  assertRepoFile,
  cleanCloudflareEnv,
  collectFiles,
  makeTempStateDir,
  readRepoText,
  runNpm,
  WORKER_PREVIEW_DEFAULT_PORT,
} from "./phase7-helpers.mjs";

// AC-37: vinext Cloudflare Worker build/config (Worker digipark, D1 binding DB,
// no secrets), credential-free local build and local Worker preview smoke
// against isolated local D1 state, while local Next.js scripts keep working.

const PREVIEW_BASE_URL = `http://localhost:${WORKER_PREVIEW_DEFAULT_PORT}`;

let cachedWorkerBuild = null;

function ensureWorkerBuild() {
  if (cachedWorkerBuild) return cachedWorkerBuild;
  assertScript("build:worker");
  const env = cleanCloudflareEnv();
  const result = runNpm(["run", "build:worker"], { env, timeout: 300_000 });
  cachedWorkerBuild = result;
  return result;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function responseSetCookies(res) {
  const headers = res.headers;
  if (typeof headers.getSetCookie === "function") return headers.getSetCookie();
  const raw = headers.get("set-cookie");
  return raw ? [raw] : [];
}

async function httpRequest(route, options = {}) {
  const headers = { accept: "application/json", ...(options.headers ?? {}) };
  let body;
  if (options.body !== undefined) {
    headers["content-type"] = "application/json";
    body = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
  }
  if (options.cookie) headers.cookie = options.cookie;
  const res = await fetch(`${PREVIEW_BASE_URL}${route}`, {
    method: options.method ?? "GET",
    headers,
    body,
    redirect: options.redirect ?? "manual",
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return {
    status: res.status,
    headers: res.headers,
    text,
    json,
    setCookies: responseSetCookies(res),
  };
}

function startPreview(env) {
  const child = spawn("npm", ["run", "preview:worker"], {
    cwd: repoRoot,
    env,
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let logs = "";
  child.stdout?.on("data", (chunk) => {
    logs += String(chunk);
  });
  child.stderr?.on("data", (chunk) => {
    logs += String(chunk);
  });
  const exited = new Promise((resolve) => {
    child.on("exit", (code, signal) => resolve({ code, signal }));
  });
  return { child, exited, getLogs: () => logs };
}

async function stopPreview(proc) {
  if (!proc) return;
  if (proc.child.exitCode !== null) return;
  try {
    process.kill(-proc.child.pid, "SIGTERM");
  } catch {
    // Process already gone.
  }
  await Promise.race([proc.exited, sleep(5_000)]);
  if (proc.child.exitCode === null) {
    try {
      process.kill(-proc.child.pid, "SIGKILL");
    } catch {
      // Process already gone.
    }
    await proc.exited;
  }
}

async function waitForPreview(proc, timeoutMs = 90_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    if (proc.child.exitCode !== null) {
      throw new Error(`Worker preview exited early (code=${proc.child.exitCode})\nlogs:\n${proc.getLogs()}`);
    }
    try {
      const res = await fetch(`${PREVIEW_BASE_URL}/api/health`, { redirect: "manual" });
      if (res.status > 0) return res;
    } catch (error) {
      lastError = error;
    }
    await sleep(250);
  }
  throw new Error(`Worker preview did not become ready at ${PREVIEW_BASE_URL}: ${lastError}\nlogs:\n${proc.getLogs()}`);
}

test("AC-37: Worker config/scripts pin digipark Worker, D1 binding DB, vinext build and safe secrets handling", () => {
  assertRepoFile("vite.config.ts", "Phase 7 requires vite.config.ts for the vinext Cloudflare build");
  assertRepoFile("cloudflare.config.ts", "Phase 7 requires cloudflare.config.ts for the digipark Worker");
  assertRepoFile("src/lib/db-worker.ts", "Phase 7 requires a Worker DB entry src/lib/db-worker.ts");

  const scripts = packageScripts();
  assert.equal(
    scripts["build:worker"],
    "vite build",
    'package.json must pin "build:worker": "vite build"',
  );
  assert.equal(
    scripts["preview:worker"],
    "tsx scripts/preview-worker.ts",
    'package.json must pin "preview:worker": "tsx scripts/preview-worker.ts"',
  );
  assert.equal(
    scripts["test:worker"],
    "node --test tests/acceptance/ac-37-worker.test.mjs",
    'package.json must pin "test:worker": "node --test tests/acceptance/ac-37-worker.test.mjs"',
  );
  assert.match(scripts.build ?? "", /\bnext\s+build\b/, "npm run build must remain the local Next.js build");
  assert.match(scripts.dev ?? "", /\bnext\s+dev\b/, "npm run dev must remain the local Next.js dev server");
  const gateParts = String(scripts.gate ?? "")
    .split("&&")
    .map((part) => part.trim().replace(/\s+/g, " "));
  for (const expected of ["npm run lint", "npm run typecheck", "npm test", "npm run build"]) {
    assert.ok(gateParts.includes(expected), `npm run gate must still run "${expected}" (got: ${scripts.gate})`);
  }

  const cf = readRepoText("cloudflare.config.ts");
  assert.match(cf, /name\s*:\s*["']digipark["']/, 'cloudflare.config.ts must target Worker name "digipark"');
  assert.match(cf, /\bDB\s*:\s*bindings\.d1\s*\(/, "cloudflare.config.ts must declare D1 binding DB via bindings.d1(...)");
  assert.match(cf, /name\s*:\s*["']harbourline["']/, 'D1 binding must target database name "harbourline"');
  assert.match(cf, /compatibilityDate\s*:\s*["']\d{4}-\d{2}-\d{2}["']/, "cloudflare.config.ts must pin a compatibilityDate");
  assert.doesNotMatch(
    cf,
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
    "cloudflare.config.ts must not contain a literal Cloudflare account/database UUID",
  );
  assertNoLiteralSecrets(cf, "cloudflare.config.ts");

  const vite = readRepoText("vite.config.ts");
  assert.match(vite, /vinext/i, "vite.config.ts must configure vinext");
  assert.match(vite, /cloudflare/i, "vite.config.ts must configure the Cloudflare Vite plugin");
  assert.match(vite, /db-worker/, "vite.config.ts must alias the Worker DB entry src/lib/db-worker.ts");
  assertNoLiteralSecrets(vite, "vite.config.ts");

  const pkg = readJson("package.json");
  const deps = Object.keys({ ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) });
  for (const required of ["vinext", "@vinext/cloudflare", "cf", "@cloudflare/vite-plugin"]) {
    assert.ok(deps.includes(required), `package.json must declare Phase 7 dependency "${required}"`);
  }
});

test("AC-37/AC-39: approved @vinext/cloudflare deploy preflight passes without Cloudflare credentials and without an ISR cache adapter", () => {
  const env = cleanCloudflareEnv();
  assert.equal(env.CLOUDFLARE_API_TOKEN, undefined, "preflight test must run without Cloudflare credentials");
  assert.equal(env.CLOUDFLARE_ACCOUNT_ID, undefined, "preflight test must run without Cloudflare credentials");
  const result = runNpm(
    ["exec", "--", "@vinext/cloudflare", "deploy", "--skip-build", "--dry-run"],
    { env, timeout: 120_000 },
  );
  const output = `${result.stdout}\n${result.stderr}`;
  assert.equal(
    result.status,
    0,
    `npx @vinext/cloudflare deploy --skip-build --dry-run must exit 0 without Cloudflare credentials\noutput:\n${output}`,
  );
  assert.match(output, /ISR:\s+none/i, "the app must not be detected as ISR/cached");
  assert.doesNotMatch(
    output,
    /uses ISR\s*\/\s*caching|no cache adapter|Missing Cloudflare deployment setup|Missing deployment dependencies/i,
    `deploy preflight must not fail on ISR/cache adapter detection\noutput:\n${output}`,
  );
  assert.match(output, /Dry run complete\. No build or deploy performed\./);
});

test("AC-37: npm run build:worker succeeds locally without Cloudflare credentials and emits deployable Worker output under dist/", () => {
  const result = ensureWorkerBuild();
  assert.equal(
    result.status,
    0,
    `npm run build:worker must exit 0 without Cloudflare credentials\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
  );
  const distDir = path.join(repoRoot, "dist");
  assert.ok(existsSync(distDir), "npm run build:worker must emit build output under dist/");
  const files = collectFiles(distDir);
  assert.ok(files.length > 0, "dist/ build output must not be empty");
  const serverFiles = files.filter((file) => file.startsWith(path.join(distDir, "server") + path.sep));
  assert.ok(serverFiles.length > 0, "dist/server/ must contain deployable Worker output");
  assert.ok(
    files.some((file) => /\.(?:js|mjs|cjs)$/.test(file)),
    "dist/ must contain generated Worker JavaScript output",
  );

  const nodeOnlyPattern = /node:sqlite|node:fs|DatabaseSync/;
  for (const file of files.filter((candidate) => /\.(?:js|mjs|cjs)$/.test(candidate))) {
    const content = readText(path.relative(repoRoot, file));
    assert.doesNotMatch(
      content,
      nodeOnlyPattern,
      `built Worker output ${path.relative(repoRoot, file)} must not contain node:sqlite/node:fs/DatabaseSync`,
    );
  }
});

test("AC-37: local Worker preview smoke boots built Worker against isolated local D1, serves PWA/auth/API and persists writes across restart", async () => {
  assertScript("preview:worker");
  assertScript("db:migrate:local");
  assertScript("bootstrap:manager");
  assertScript("test:worker");
  const build = ensureWorkerBuild();
  assert.equal(build.status, 0, `Worker build must pass before preview smoke:\n${build.stderr}`);

  const stateDir = makeTempStateDir("harbourline-worker-preview-");
  const env = cleanCloudflareEnv();
  const managerEmail = "manager@harbourline.test";
  const managerPassword = "Worker-Smoke-Pass-42!";
  env.HARBOURLINE_WORKER_STATE_DIR = stateDir;
  env.WORKER_PREVIEW_PORT = String(WORKER_PREVIEW_DEFAULT_PORT);
  env.BOOTSTRAP_MANAGER_EMAIL = managerEmail;
  env.BOOTSTRAP_MANAGER_PASSWORD = managerPassword;
  env.BOOTSTRAP_MANAGER_FIRST_NAME = "Avery";
  env.BOOTSTRAP_MANAGER_LAST_NAME = "Quinn";
  env.NODE_ENV = "production";

  let preview = null;
  try {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const migrate = runNpm(["run", "db:migrate:local"], { env, timeout: 120_000 });
      assert.equal(
        migrate.status,
        0,
        `npm run db:migrate:local run #${attempt} must exit 0 against an isolated local D1 state dir\nstdout:\n${migrate.stdout}\nstderr:\n${migrate.stderr}`,
      );
    }

    const bootstrap = runNpm(["run", "bootstrap:manager", "--", "--local"], { env, timeout: 120_000 });
    assert.equal(
      bootstrap.status,
      0,
      `npm run bootstrap:manager -- --local must create the production manager\nstdout:\n${bootstrap.stdout}\nstderr:\n${bootstrap.stderr}`,
    );
    assert.ok(
      !bootstrap.stdout.includes(managerPassword) &&
        !bootstrap.stderr.includes(managerPassword) &&
        !bootstrap.stdout.includes("scrypt$") &&
        !bootstrap.stderr.includes("scrypt$"),
      "bootstrap:manager must never print the manager password or hash",
    );
    const secondBootstrap = runNpm(["run", "bootstrap:manager", "--", "--local"], {
      env,
      timeout: 120_000,
    });
    assert.notEqual(
      secondBootstrap.status,
      0,
      "bootstrap:manager must refuse a second run when a manager already exists",
    );
    assert.ok(
      !secondBootstrap.stdout.includes(managerPassword) &&
        !secondBootstrap.stderr.includes(managerPassword),
      "second bootstrap refusal must not print the manager password",
    );

    preview = startPreview(env);
    await waitForPreview(preview);

    const health = await httpRequest("/api/health");
    assert.equal(health.status, 200);
    assert.match(health.headers.get("content-type") ?? "", /application\/json/i);
    assert.deepEqual(health.json, { status: "ok", database: "ok" });
    assert.ok(!health.text.includes(managerPassword), "health response must not leak secrets");

    const loginPage = await httpRequest("/login", { headers: { accept: "text/html" } });
    assert.equal(loginPage.status, 200, "Worker preview must serve /login");
    assert.match(loginPage.text, /harbourline/i);
    assert.doesNotMatch(
      loginPage.text,
      /demo1234|maya@kestrel\.test|owen@kestrel\.test|demo workspace:/i,
      "production Worker /login HTML must not advertise demo credentials or the demo hint",
    );

    const manifest = await httpRequest("/manifest.webmanifest");
    assert.equal(manifest.status, 200, "Worker preview must serve /manifest.webmanifest");
    assert.match(String(manifest.json?.name ?? "").toLowerCase(), /harbourline/);
    assert.equal(manifest.json?.short_name, "harbourline");
    assert.equal(manifest.json?.display, "standalone");
    const iconSizes = (manifest.json?.icons ?? []).map((icon) => String(icon.sizes));
    assert.ok(iconSizes.includes("192x192") && iconSizes.includes("512x512"), "manifest must expose 192/512 icons");
    assert.ok(
      (manifest.json?.icons ?? []).some((icon) => String(icon.purpose ?? "").includes("maskable")),
      "manifest must expose a maskable icon",
    );

    const serviceWorker = await httpRequest("/sw.js");
    assert.equal(serviceWorker.status, 200, "Worker preview must serve /sw.js");
    assert.match(serviceWorker.text, /harbourline-shell-v2/);

    const unauth = await httpRequest("/api/dashboard");
    assert.equal(unauth.status, 401, "protected API must return 401 without a session cookie");
    assert.ok(unauth.json && typeof unauth.json.error === "string");

    const login = await httpRequest("/api/auth/login", {
      method: "POST",
      body: { email: managerEmail, password: managerPassword },
    });
    assert.equal(
      login.status,
      200,
      `bootstrapped manager login must succeed\nbody: ${login.text}`,
    );
    assert.equal(login.json?.user?.role, "manager");
    assert.equal(String(login.json?.user?.email).toLowerCase(), managerEmail.toLowerCase());
    const sessionSetCookie = login.setCookies.find((value) => /harbourline_session=/.test(value));
    assert.ok(sessionSetCookie, "login must set the harbourline_session cookie");
    const setCookieLower = sessionSetCookie.toLowerCase();
    assert.ok(setCookieLower.includes("httponly"), "session cookie must be HttpOnly");
    assert.ok(setCookieLower.includes("samesite=lax"), "session cookie must be SameSite=Lax");
    assert.ok(setCookieLower.includes("secure"), "session cookie must be Secure in production");
    const sessionCookie = sessionSetCookie.split(";")[0];

    const dashboard = await httpRequest("/api/dashboard", { cookie: sessionCookie });
    assert.equal(dashboard.status, 200, "authenticated dashboard API must work through Worker preview");
    assert.equal(dashboard.json?.role, "manager");

    const home = await httpRequest("/home", {
      cookie: sessionCookie,
      headers: { accept: "text/html" },
    });
    assert.equal(home.status, 200, "authenticated /home must render through Worker preview");

    const staff = await httpRequest("/api/staff", { cookie: sessionCookie });
    assert.equal(staff.status, 200, "authenticated manager staff API must work through Worker preview");
    const staffRows = staff.json?.staff ?? [];
    assert.equal(staffRows.length, 1, "production bootstrap must leave exactly one staff account");
    assert.equal(String(staffRows[0]?.email).toLowerCase(), managerEmail.toLowerCase());
    assert.ok(
      !staffRows.some((row) => String(row.email).endsWith("@kestrel.test")),
      "Worker production data must never contain seeded demo staff",
    );

    const channelRes = await httpRequest("/api/team/channels", {
      method: "POST",
      cookie: sessionCookie,
      body: { name: "Worker Smoke Channel" },
    });
    assert.equal(channelRes.status, 201, `Worker preview must allow an authenticated write: ${channelRes.text}`);
    const channelId = Number(channelRes.json?.channel?.id);
    assert.ok(Number.isInteger(channelId) && channelId > 0);

    const messageRes = await httpRequest(`/api/team/channels/${channelId}/messages`, {
      method: "POST",
      cookie: sessionCookie,
      body: { body: "worker persistence round trip" },
    });
    assert.equal(messageRes.status, 201, `Worker preview must persist channel messages: ${messageRes.text}`);
    assert.equal(messageRes.json?.message?.body, "worker persistence round trip");

    const convList = await httpRequest("/api/team/conversations", { cookie: sessionCookie });
    assert.equal(convList.status, 200);
    assert.ok(
      (convList.json?.conversations ?? []).some(
        (conv) => conv.kind === "channel" && Number(conv.id) === channelId,
      ),
      "created channel must appear in conversation list",
    );

    await stopPreview(preview);
    preview = null;

    preview = startPreview(env);
    await waitForPreview(preview);
    const persistedMessages = await httpRequest(`/api/team/channels/${channelId}/messages`, {
      cookie: sessionCookie,
    });
    assert.equal(
      persistedMessages.status,
      200,
      `session and message must persist across Worker preview restart: ${persistedMessages.text}`,
    );
    assert.ok(
      (persistedMessages.json?.messages ?? []).some(
        (message) => message.body === "worker persistence round trip",
      ),
      "D1 write must persist across Worker preview restart",
    );
  } finally {
    await stopPreview(preview);
    try {
      rmSync(stateDir, { recursive: true, force: true });
    } catch {
      cleanupDir(stateDir);
    }
  }
});

test("AC-37: local Next.js dev/build/gate scripts remain intact alongside the Worker build", () => {
  const scripts = packageScripts();
  assert.match(scripts.dev, /\bnext\s+dev\b/);
  assert.match(scripts.build, /\bnext\s+build\b/);
  assert.match(scripts.start, /\bnext\s+start\b/);
  assert.match(scripts.lint, /eslint/i);
  assert.match(scripts.typecheck, /\btsc\b.*--noEmit|--noEmit.*\btsc\b/);
  assert.match(scripts.test, /\bnode\s+--test\b/);
  assert.match(scripts["test:e2e"], /\bplaywright\s+test\b/);
  assert.doesNotMatch(scripts.build, /worker|vite/i, "npm run build must stay the local Next.js build");
  assert.notEqual(scripts["build:worker"], scripts.build, "build:worker must be distinct from the local Next.js build");
});
