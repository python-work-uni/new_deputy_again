import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { cleanupDir, makeTempDir, repoRoot } from "./helpers.mjs";
import { assertRepoFile, cleanCloudflareEnv, readRepoText, runTsxCheck } from "./phase7-helpers.mjs";

// AC-36: remote D1 adapter must implement SqlDatabase.batch as a single
// atomic Cloudflare D1 REST batch request ({ batch: [...] }), map results in
// statement order, reject statements from another adapter, and leave no
// partial writes on failure. Remote migration and remote bootstrap paths must
// consume that atomic adapter.

test("AC-36: remote D1 adapter sends one atomic batch request, maps ordered normalized results, validates ownership and fails closed on rejection", () => {
  assertRepoFile("scripts/d1-remote.ts", "Phase 7 requires scripts/d1-remote.ts remote D1 adapter");
  const dir = makeTempDir("harbourline-ac36-remote-");
  const code = `
    import assert from "node:assert/strict";
    const requests = [];
    const rows = ["existing"];
    const json = (status, payload) => new Response(JSON.stringify(payload), {
      status,
      headers: { "content-type": "application/json" },
    });
    globalThis.fetch = async (url, init = {}) => {
      const urlText = String(url);
      const method = init.method ?? "GET";
      if (urlText.includes("/d1/database?name=harbourline")) {
        return json(200, { success: true, result: [{ name: "harbourline", uuid: "test-db-uuid" }] });
      }
      if (urlText.endsWith("/query") && method === "POST") {
        const body = JSON.parse(String(init.body));
        requests.push({ url: urlText, method, body });
        if (Array.isArray(body.batch)) {
          if (
            body.batch.some(
              (entry) =>
                String(entry.sql).includes("FAIL") ||
                (Array.isArray(entry.params) && entry.params.includes("FAIL")),
            )
          ) {
            return json(400, {
              success: false,
              errors: [{ code: 7500, message: "D1_ERROR: UNIQUE constraint failed: items.name" }],
            });
          }
          const result = body.batch.map((entry) => {
            const sql = String(entry.sql);
            let changes = 1;
            let lastRowId = 0;
            if (sql.startsWith("INSERT")) {
              rows.push(entry.params && entry.params[0]);
              lastRowId = rows.length;
            } else if (sql.startsWith("UPDATE")) {
              changes = 2;
            }
            return { success: true, results: [], meta: { changes, last_row_id: lastRowId } };
          });
          return json(200, { success: true, result });
        }
        return json(200, {
          success: true,
          result: [{ success: true, results: [], meta: { changes: 0, last_row_id: 0 } }],
        });
      }
      throw new Error("Unexpected fetch " + method + " " + urlText);
    };

    process.env.CLOUDFLARE_API_TOKEN = "remote-batch-test-token";
    process.env.CLOUDFLARE_ACCOUNT_ID = "remote-batch-test-account";
    const { withRemoteD1Database } = await import("./scripts/d1-remote.ts");

    const batchResults = await withRemoteD1Database(async (db) => {
      assert.deepEqual(await db.batch([]), [], "empty batch must not issue a request");
      return db.batch([
        db.prepare("INSERT INTO items (name) VALUES (?)").bind("alpha"),
        db.prepare("UPDATE items SET name = ? WHERE name = ?").bind("beta", "alpha"),
        db.prepare("INSERT INTO items (name) VALUES (?)").bind("gamma"),
      ]);
    });
    assert.deepEqual(batchResults, [
      { success: true, changes: 1, lastInsertRowid: 2 },
      { success: true, changes: 2, lastInsertRowid: 0 },
      { success: true, changes: 1, lastInsertRowid: 3 },
    ]);
    assert.equal(requests.length, 1, "multi-statement batch must issue exactly one HTTP request");
    assert.ok(
      requests[0].url.includes("/accounts/remote-batch-test-account/d1/database/test-db-uuid/query"),
      "batch must use the D1 database query endpoint",
    );
    assert.equal(
      Object.prototype.hasOwnProperty.call(requests[0].body, "sql"),
      false,
      "batch must not send top-level single-query sql",
    );
    assert.equal(Array.isArray(requests[0].body.batch), true, "batch must send a top-level batch array");
    assert.deepEqual(requests[0].body.batch, [
      { sql: "INSERT INTO items (name) VALUES (?)", params: ["alpha"] },
      { sql: "UPDATE items SET name = ? WHERE name = ?", params: ["beta", "alpha"] },
      { sql: "INSERT INTO items (name) VALUES (?)", params: ["gamma"] },
    ]);
    assert.deepEqual(rows, ["existing", "alpha", "gamma"]);

    await assert.rejects(
      withRemoteD1Database(async (db) => {
        await db.batch([
          db.prepare("INSERT INTO items (name) VALUES (?)").bind("delta"),
          db.prepare("INSERT INTO items (name) VALUES (?)").bind("FAIL"),
        ]);
      }),
      /UNIQUE constraint failed/,
      "rejected batch must reject cleanly",
    );
    assert.equal(requests.length, 2, "rejected batch must also be a single batch request");
    assert.equal(Array.isArray(requests[1].body.batch), true);
    assert.equal(requests[1].body.batch.length, 2, "rejected batch request must contain every statement together");
    assert.deepEqual(rows, ["existing", "alpha", "gamma"], "rejected batch must leave no partial writes");
    assert.ok(!rows.includes("delta"), "first statement of rejected batch must not persist");

    let dbA;
    await withRemoteD1Database(async (db) => {
      dbA = db;
    });
    let dbB;
    await withRemoteD1Database(async (db) => {
      dbB = db;
    });
    const requestCountBefore = requests.length;
    await assert.rejects(
      dbA.batch([
        dbA.prepare("INSERT INTO items (name) VALUES (?)").bind("ok"),
        dbB.prepare("INSERT INTO items (name) VALUES (?)").bind("cross"),
      ]),
      /same remote D1 adapter/i,
      "batch must reject statements created by another remote adapter",
    );
    assert.equal(
      requests.length,
      requestCountBefore,
      "cross-adapter rejection must happen before any HTTP request",
    );
  `;
  try {
    runTsxCheck(code, {
      label: "AC-36 remote D1 atomic batch adapter",
      env: {
        ...cleanCloudflareEnv(),
        CLOUDFLARE_API_TOKEN: "remote-batch-test-token",
        CLOUDFLARE_ACCOUNT_ID: "remote-batch-test-account",
      },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-36: remote migration and remote bootstrap CLIs consume the atomic D1 batch adapter", () => {
  assertRepoFile("scripts/d1-migrate.ts", "Phase 7 requires scripts/d1-migrate.ts");
  assertRepoFile("scripts/bootstrap-manager.ts", "Phase 7 requires scripts/bootstrap-manager.ts");
  assert.match(
    readRepoText("scripts/d1-migrate.ts"),
    /withRemoteD1Database/,
    "remote migration must run through withRemoteD1Database",
  );
  assert.match(
    readRepoText("scripts/bootstrap-manager.ts"),
    /withRemoteD1Database/,
    "remote bootstrap must run through withRemoteD1Database",
  );

  const dir = makeTempDir("harbourline-ac36-remote-cli-");
  const preloadPath = path.join(dir, "mock-cloudflare-fetch.mjs");
  writeFileSync(
    preloadPath,
    `import { writeFileSync } from "node:fs";
const logPath = process.env.MOCK_REMOTE_LOG;
const state = { requests: [] };
const flush = () => writeFileSync(logPath, JSON.stringify(state.requests));
const json = (status, payload) => new Response(JSON.stringify(payload), {
  status,
  headers: { "content-type": "application/json" },
});
globalThis.fetch = async (url, init = {}) => {
  const urlText = String(url);
  const method = init.method ?? "GET";
  if (urlText.includes("/d1/database?name=harbourline")) {
    state.requests.push({ kind: "list", method });
    flush();
    return json(200, { success: true, result: [{ name: "harbourline", uuid: "test-db-uuid" }] });
  }
  if (urlText.endsWith("/query") && method === "POST") {
    const body = JSON.parse(String(init.body));
    state.requests.push({ kind: Array.isArray(body.batch) ? "batch" : "single", body });
    flush();
    if (Array.isArray(body.batch)) {
      return json(200, {
        success: true,
        result: body.batch.map((entry, index) => ({
          success: true,
          results: [],
          meta: { changes: 1, last_row_id: 100 + index },
        })),
      });
    }
    let results = [];
    if (String(body.sql).includes("COUNT(*) AS count FROM business")) results = [{ count: 0 }];
    return json(200, {
      success: true,
      result: [{ success: true, results, meta: { changes: 0, last_row_id: 0 } }],
    });
  }
  throw new Error("Unexpected fetch " + method + " " + urlText);
};
`,
    "utf8",
  );

  const runRemoteCli = (scriptArgs, env) => {
    const res = spawnSync("npx", ["tsx", ...scriptArgs], {
      cwd: repoRoot,
      env: {
        ...cleanCloudflareEnv(),
        ...env,
        NODE_OPTIONS: `--import=${pathToFileURL(preloadPath).href}`,
      },
      encoding: "utf8",
      timeout: 180_000,
    });
    return {
      status: res.status,
      signal: res.signal,
      error: res.error,
      stdout: res.stdout ?? "",
      stderr: res.stderr ?? "",
    };
  };

  try {
    const migrateLog = path.join(dir, "migrate-requests.json");
    const migrateToken = "remote-migrate-test-token";
    const migrate = runRemoteCli(["scripts/d1-migrate.ts", "--remote"], {
      MOCK_REMOTE_LOG: migrateLog,
      CLOUDFLARE_API_TOKEN: migrateToken,
      CLOUDFLARE_ACCOUNT_ID: "remote-migrate-test-account",
    });
    assert.equal(
      migrate.status,
      0,
      `remote migration CLI must exit 0 against the mocked Cloudflare API (signal=${migrate.signal}, error=${migrate.error})\nstdout:\n${migrate.stdout}\nstderr:\n${migrate.stderr}`,
    );
    assert.ok(
      !migrate.stdout.includes(migrateToken) && !migrate.stderr.includes(migrateToken),
      "remote migration must never print the Cloudflare API token",
    );
    for (const name of [
      "001_phase1_foundation",
      "002_phase2_rostering",
      "003_phase3_timesheets",
      "004_phase4_payroll",
      "005_phase5_team",
      "006_phase12_schedule_areas",
      "007_phase13_location",
      "008_phase14_pay_categories",
      "009_phase15_week_shift_templates",
    ]) {
      assert.match(
        migrate.stdout,
        new RegExp(`Applied migration ${name}`),
        `remote migration must report applying ${name}`,
      );
    }
    const migrateRequests = JSON.parse(readFileSync(migrateLog, "utf8"));
    const migrateBatches = migrateRequests.filter((request) => request.kind === "batch");
    assert.equal(
      migrateBatches.length,
      9,
      "each pending migration must be applied with exactly one atomic batch request",
    );
    for (const batch of migrateBatches) {
      assert.equal(Object.prototype.hasOwnProperty.call(batch.body, "sql"), false);
      assert.ok(batch.body.batch.length >= 2, "migration batch must include schema statements plus its migrations row");
      assert.ok(
        batch.body.batch.some((entry) => /INSERT INTO migrations/i.test(String(entry.sql))),
        "migration batch must record the applied migration in the same atomic batch",
      );
    }
    const migrateSingles = migrateRequests.filter((request) => request.kind === "single");
    assert.equal(migrateSingles.length, 2, "only migrations table setup and applied-name lookup may be single queries");
    for (const single of migrateSingles) {
      assert.match(
        String(single.body.sql),
        /^(?:CREATE TABLE IF NOT EXISTS migrations|SELECT name FROM migrations)\b/i,
        "remote migration must not send schema migration statements individually",
      );
    }

    const bootstrapLog = path.join(dir, "bootstrap-requests.json");
    const bootstrapToken = "remote-bootstrap-test-token";
    const bootstrapPassword = "Remote-Bootstrap-Pass-42!";
    const bootstrap = runRemoteCli(["scripts/bootstrap-manager.ts", "--remote"], {
      MOCK_REMOTE_LOG: bootstrapLog,
      CLOUDFLARE_API_TOKEN: bootstrapToken,
      CLOUDFLARE_ACCOUNT_ID: "remote-bootstrap-test-account",
      BOOTSTRAP_MANAGER_EMAIL: "manager@harbourline.test",
      BOOTSTRAP_MANAGER_PASSWORD: bootstrapPassword,
      BOOTSTRAP_MANAGER_FIRST_NAME: "Avery",
      BOOTSTRAP_MANAGER_LAST_NAME: "Quinn",
    });
    assert.equal(
      bootstrap.status,
      0,
      `remote bootstrap CLI must exit 0 against the mocked Cloudflare API (signal=${bootstrap.signal}, error=${bootstrap.error})\nstdout:\n${bootstrap.stdout}\nstderr:\n${bootstrap.stderr}`,
    );
    assert.match(bootstrap.stdout, /Production manager ready: manager@harbourline\.test/);
    assert.ok(
      !bootstrap.stdout.includes(bootstrapPassword) &&
        !bootstrap.stderr.includes(bootstrapPassword) &&
        !bootstrap.stdout.includes(bootstrapToken) &&
        !bootstrap.stderr.includes(bootstrapToken),
      "remote bootstrap must never print the password or Cloudflare token",
    );
    const bootstrapRequests = JSON.parse(readFileSync(bootstrapLog, "utf8"));
    const bootstrapBatches = bootstrapRequests.filter((request) => request.kind === "batch");
    assert.equal(
      bootstrapBatches.length,
      1,
      "remote bootstrap must write baseline and manager rows in exactly one atomic batch request",
    );
    const batchEntries = bootstrapBatches[0].body.batch;
    assert.ok(batchEntries.length >= 9, "bootstrap batch must include baseline, manager and profile inserts");
    assert.ok(
      batchEntries.some(
        (entry) =>
          /INSERT INTO users/i.test(String(entry.sql)) &&
          Array.isArray(entry.params) &&
          entry.params.some((value) => String(value).toLowerCase() === "manager@harbourline.test"),
      ),
      "bootstrap batch must include the manager user insert",
    );
    assert.ok(
      batchEntries.some((entry) => /INSERT INTO employee_profiles/i.test(String(entry.sql))),
      "bootstrap batch must include the manager profile insert",
    );
    assert.equal(
      JSON.stringify(bootstrapBatches[0].body).includes(bootstrapPassword),
      false,
      "bootstrap batch must carry the scrypt hash, never the plaintext password",
    );
    const bootstrapSingles = bootstrapRequests.filter((request) => request.kind === "single");
    assert.ok(
      bootstrapSingles.every((request) => /^SELECT\b/i.test(String(request.body.sql))),
      "remote bootstrap may only issue read single queries; all writes must be batched atomically",
    );
  } finally {
    cleanupDir(dir);
  }
});
