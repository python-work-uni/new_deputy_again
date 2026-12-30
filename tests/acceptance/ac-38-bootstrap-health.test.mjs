import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { cleanupDir, makeTempDir, readText, runNpmScript } from "./helpers.mjs";
import {
  assertRepoFile,
  migrationFiles,
  readRepoText,
  runTsxCheck,
} from "./phase7-helpers.mjs";

// AC-38: clean production bootstrap (one private scrypt-hashed manager from
// env, idempotent refusal, never demo seed/demo1234) and unauthenticated
// /api/health exact JSON (200 healthy, 503 safe JSON on DB failure).

test("AC-38: production bootstrap creates one scrypt-hashed manager with baseline only and refuses missing/invalid/existing inputs", () => {
  assertRepoFile("src/lib/bootstrap.ts", "Phase 7 requires src/lib/bootstrap.ts production bootstrap module");
  assertRepoFile("src/lib/sql.ts", "Phase 7 requires src/lib/sql.ts async SQL interface");
  assertRepoFile("src/lib/node-sql.ts", "Phase 7 requires src/lib/node-sql.ts Node adapter");
  migrationFiles();

  const dir = makeTempDir("harbourline-ac38-bootstrap-");
  try {
    const code = `
      import assert from "node:assert/strict";
      import { mkdirSync, readdirSync, readFileSync } from "node:fs";
      import path from "node:path";
      import { DatabaseSync } from "node:sqlite";
      const root = ${JSON.stringify(dir)};
      const freshDb = (name) => {
        const dbPath = path.join(root, name);
        const raw = new DatabaseSync(dbPath);
        raw.exec("PRAGMA foreign_keys = ON;");
        const files = readdirSync("migrations").filter((file) => /^\\d{3}_[a-z0-9_]+\\.sql$/.test(file)).sort();
        for (const file of files) raw.exec(readFileSync(path.join("migrations", file), "utf8"));
        raw.close();
        return dbPath;
      };
      const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
      const { bootstrapProductionManager } = await import("./src/lib/bootstrap.ts");
      const { verifyPassword, hashPassword } = await import("./src/lib/password.ts");
      assert.equal(typeof bootstrapProductionManager, "function", "src/lib/bootstrap.ts must export bootstrapProductionManager");

      const missing = createNodeSqlDatabase(freshDb("missing.sqlite"));
      const invalidEnvs = [
        {},
        { BOOTSTRAP_MANAGER_EMAIL: "manager@harbourline.test" },
        { BOOTSTRAP_MANAGER_PASSWORD: "Strong-Bootstrap-Pass-42!" },
        { BOOTSTRAP_MANAGER_EMAIL: "   ", BOOTSTRAP_MANAGER_PASSWORD: "Strong-Bootstrap-Pass-42!" },
        { BOOTSTRAP_MANAGER_EMAIL: "not-an-email", BOOTSTRAP_MANAGER_PASSWORD: "Strong-Bootstrap-Pass-42!" },
        { BOOTSTRAP_MANAGER_EMAIL: "manager@harbourline.test", BOOTSTRAP_MANAGER_PASSWORD: "short" },
        { BOOTSTRAP_MANAGER_EMAIL: "manager@harbourline.test", BOOTSTRAP_MANAGER_PASSWORD_HASH: "plain-text-not-scrypt" },
        {
          BOOTSTRAP_MANAGER_EMAIL: "manager@harbourline.test",
          BOOTSTRAP_MANAGER_PASSWORD: "Strong-Bootstrap-Pass-42!",
          BOOTSTRAP_MANAGER_PASSWORD_HASH: "scrypt$00000000000000000000000000000000$00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
        },
      ];
      for (const env of invalidEnvs) {
        await assert.rejects(
          Promise.resolve().then(() => bootstrapProductionManager(missing, env)),
          /bootstrap|BOOTSTRAP|manager|email|password|hash|missing|required|invalid|scrypt/i,
          "invalid bootstrap env must be refused",
        );
      }
      assert.equal(Number((await missing.prepare("SELECT COUNT(*) AS count FROM users").first()).count), 0, "refused bootstrap must create no users");
      assert.equal(Number((await missing.prepare("SELECT COUNT(*) AS count FROM business").first()).count), 0, "refused bootstrap must not write partial baseline rows");

      const valid = createNodeSqlDatabase(freshDb("valid.sqlite"));
      const email = "manager@harbourline.test";
      const password = "Strong-Bootstrap-Pass-42!";
      const created = await bootstrapProductionManager(valid, {
        BOOTSTRAP_MANAGER_EMAIL: email,
        BOOTSTRAP_MANAGER_PASSWORD: password,
        BOOTSTRAP_MANAGER_FIRST_NAME: "Avery",
        BOOTSTRAP_MANAGER_LAST_NAME: "Quinn",
      });
      assert.equal(created.created, true);
      assert.equal(String(created.email).toLowerCase(), email.toLowerCase());
      assert.equal(created.role, "manager");
      assert.ok(Number.isInteger(Number(created.userId)) && Number(created.userId) > 0);

      const users = await valid.prepare("SELECT id, email, password_hash, role, active FROM users ORDER BY id").all();
      assert.equal(users.length, 1, "production bootstrap must create exactly one user");
      const manager = users[0];
      assert.equal(String(manager.email).toLowerCase(), email.toLowerCase());
      assert.equal(String(manager.role), "manager");
      assert.equal(Number(manager.active), 1);
      assert.match(
        String(manager.password_hash),
        /^scrypt\\$[0-9a-f]{32}\\$[0-9a-f]{128}$/,
        "bootstrap password must be stored as a salted scrypt hash",
      );
      assert.notEqual(String(manager.password_hash), password);
      assert.ok(!String(manager.password_hash).includes(password), "hash must not contain plaintext password");
      assert.equal(verifyPassword(password, String(manager.password_hash)), true);
      assert.equal(verifyPassword("demo1234", String(manager.password_hash)), false);

      const profile = await valid.prepare("SELECT * FROM employee_profiles WHERE user_id = ?").bind(Number(manager.id)).first();
      assert.ok(profile, "bootstrap must create the manager employee profile");
      assert.equal(profile.first_name, "Avery");
      assert.equal(profile.last_name, "Quinn");
      const profileArea = await valid
        .prepare("SELECT a.name AS area_name FROM employee_profiles p JOIN areas a ON a.id = p.area_id WHERE p.user_id = ?")
        .bind(Number(manager.id))
        .first();
      assert.equal(profileArea.area_name, "Manager/Supervisor", "bootstrap manager profile area must be Manager/Supervisor");

      const locationRows = await valid.prepare("SELECT id, name, address, state FROM locations ORDER BY id").all();
      assert.deepEqual(
        locationRows.map((row) => ({
          id: Number(row.id),
          name: String(row.name),
          address: String(row.address),
          state: String(row.state),
        })),
        [{ id: 1, name: "Digipark Sydney", address: "1 Harbour Esplanade", state: "NSW" }],
        "production bootstrap must create exactly one Digipark Sydney baseline location (id 1) with preserved address/state and no North Quay/second location",
      );
      const managerLocation = await valid
        .prepare("SELECT l.name AS location_name, p.primary_location_id FROM employee_profiles p JOIN locations l ON l.id = p.primary_location_id WHERE p.user_id = ?")
        .bind(Number(manager.id))
        .first();
      assert.equal(managerLocation.location_name, "Digipark Sydney", "bootstrap manager must attach to Digipark Sydney");
      assert.equal(Number(managerLocation.primary_location_id), 1, "bootstrap manager primary_location_id must be 1");

      const areaRows = await valid.prepare("SELECT id, name, colour FROM areas ORDER BY id").all();
      assert.deepEqual(
        areaRows.map((row) => ({ name: String(row.name), colour: String(row.colour).toLowerCase() })),
        [
          { name: "Manager/Supervisor", colour: "#40406d" },
          { name: "Retail", colour: "#ba4993" },
          { name: "Birthday Party", colour: "#d97706" },
          { name: "Reception and 7D Cinema", colour: "#108f6e" },
          { name: "Guest Experience", colour: "#1f77bc" },
          { name: "7D", colour: "#7c3aed" },
        ],
        "bootstrap must create the six Phase 12 default areas in seed order with exact colours",
      );

      const payCategoryTable = await valid
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'pay_categories'")
        .first();
      assert.ok(payCategoryTable, "production bootstrap requires the pay_categories table (migration 008)");
      const weekTemplateTable = await valid
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'week_template_slots'")
        .first();
      assert.ok(weekTemplateTable, "production bootstrap requires the week_template_slots table (migration 009)");
      const counts = {};
      for (const table of [
        "business",
        "locations",
        "areas",
        "users",
        "employee_profiles",
        "payroll_settings",
        "public_holidays",
        "tax_brackets",
        "pay_categories",
        "week_template_slots",
        "news_posts",
        "channels",
        "conversations",
        "messages",
        "shifts",
        "leave_requests",
        "timesheet_entries",
        "clock_sessions",
        "sessions",
      ]) {
        const row = await valid.prepare("SELECT COUNT(*) AS count FROM " + table).first();
        counts[table] = Number(row.count);
      }
      assert.deepEqual(counts, {
        business: 1,
        locations: 1,
        areas: 6,
        users: 1,
        employee_profiles: 1,
        payroll_settings: 1,
        public_holidays: 11,
        tax_brackets: 5,
        pay_categories: 3,
        week_template_slots: 6,
        news_posts: 0,
        channels: 0,
        conversations: 0,
        messages: 0,
        shifts: 0,
        leave_requests: 0,
        timesheet_entries: 0,
        clock_sessions: 0,
        sessions: 0,
      });
      assert.ok(
        !users.some((user) => /@kestrel\\.test$/i.test(String(user.email))),
        "production bootstrap must never create seeded demo emails",
      );

      const beforeSecond = await valid.prepare("SELECT id, email, password_hash, role, active FROM users ORDER BY id").all();
      await assert.rejects(
        Promise.resolve().then(() =>
          bootstrapProductionManager(valid, {
            BOOTSTRAP_MANAGER_EMAIL: "second@harbourline.test",
            BOOTSTRAP_MANAGER_PASSWORD: "Another-Strong-Pass-99!",
          }),
        ),
        /manager|existing|already|bootstrap/i,
        "bootstrap must refuse to create a second manager",
      );
      const afterSecond = await valid.prepare("SELECT id, email, password_hash, role, active FROM users ORDER BY id").all();
      assert.deepEqual(afterSecond, beforeSecond, "second bootstrap refusal must not modify users");
      assert.equal(Number((await valid.prepare("SELECT COUNT(*) AS count FROM employee_profiles").first()).count), 1);

      const hashDb = createNodeSqlDatabase(freshDb("hash.sqlite"));
      const precomputed = hashPassword("Precomputed-Hash-Pass-77!");
      const hashed = await bootstrapProductionManager(hashDb, {
        BOOTSTRAP_MANAGER_EMAIL: "hashed@harbourline.test",
        BOOTSTRAP_MANAGER_PASSWORD_HASH: precomputed,
      });
      assert.equal(hashed.created, true);
      assert.equal(String(hashed.email).toLowerCase(), "hashed@harbourline.test");
      const hashedRow = await hashDb.prepare("SELECT password_hash, role FROM users WHERE id = ?").bind(Number(hashed.userId)).first();
      assert.equal(hashedRow.password_hash, precomputed);
      assert.equal(String(hashedRow.role), "manager");

      const badHashDb = createNodeSqlDatabase(freshDb("bad-hash.sqlite"));
      await assert.rejects(
        Promise.resolve().then(() =>
          bootstrapProductionManager(badHashDb, {
            BOOTSTRAP_MANAGER_EMAIL: "bad@harbourline.test",
            BOOTSTRAP_MANAGER_PASSWORD_HASH: "not-a-valid-hash",
          }),
        ),
        /hash|scrypt|invalid|bootstrap/i,
      );
      assert.equal(Number((await badHashDb.prepare("SELECT COUNT(*) AS count FROM users").first()).count), 0);
    `;
    runTsxCheck(code, {
      label: "AC-38 production bootstrap contract",
      env: { DATABASE_PATH: path.join(dir, "unused.sqlite") },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-38: bootstrap CLI/script and Worker entry never run the demo seed and never print secrets", () => {
  assertRepoFile("scripts/bootstrap-manager.ts", "Phase 7 requires scripts/bootstrap-manager.ts");
  assertRepoFile("src/lib/bootstrap.ts", "Phase 7 requires src/lib/bootstrap.ts");
  assertRepoFile("src/lib/db-worker.ts", "Phase 7 requires src/lib/db-worker.ts");
  const pkg = JSON.parse(readText("package.json"));
  assert.equal(
    pkg.scripts?.["bootstrap:manager"],
    "tsx scripts/bootstrap-manager.ts",
    'package.json must pin "bootstrap:manager": "tsx scripts/bootstrap-manager.ts"',
  );

  const cli = readRepoText("scripts/bootstrap-manager.ts");
  for (const token of [
    "--local",
    "--remote",
    "BOOTSTRAP_MANAGER_EMAIL",
    "BOOTSTRAP_MANAGER_PASSWORD",
    "BOOTSTRAP_MANAGER_PASSWORD_HASH",
    "bootstrapProductionManager",
  ]) {
    assert.ok(cli.includes(token), `scripts/bootstrap-manager.ts must support/use ${token}`);
  }
  assert.doesNotMatch(cli, /\bdemo1234\b|SEED_PASSWORD|seedDatabaseIfEmpty/, "bootstrap CLI must never use the demo seed");

  const bootstrap = readRepoText("src/lib/bootstrap.ts");
  assert.doesNotMatch(
    bootstrap,
    /\bdemo1234\b|SEED_PASSWORD|seedDatabaseIfEmpty|from\s+["']\.\/seed["']/,
    "production bootstrap module must never use demo seed data",
  );

  const workerDb = readRepoText("src/lib/db-worker.ts");
  assert.doesNotMatch(
    workerDb,
    /\bdemo1234\b|SEED_PASSWORD|seedDatabaseIfEmpty|from\s+["']\.\/seed["']/,
    "Worker DB entry must never auto-run the demo seed",
  );
  assert.doesNotMatch(
    workerDb,
    /node:(?:sqlite|fs)/,
    "Worker DB entry must not import node:sqlite/node:fs",
  );
});

test("AC-38: /api/health is unauthenticated, returns exact healthy JSON and safe 503 JSON on DB failure", () => {
  assertRepoFile("src/app/api/health/route.ts", "Phase 7 requires src/app/api/health/route.ts");
  const healthyDir = makeTempDir("harbourline-ac38-health-ok-");
  const failedDir = makeTempDir("harbourline-ac38-health-fail-");
  const healthyDbPath = path.join(healthyDir, "health.sqlite");
  const unopenableDbPath = path.join(failedDir, "not-a-database");
  try {
    const reset = runNpmScript("db:reset", { env: { DATABASE_PATH: healthyDbPath } });
    assert.equal(reset.status, 0, `db:reset for health test failed:\n${reset.stdout}\n${reset.stderr}`);

    const healthyCode = `
      import assert from "node:assert/strict";
      const mod = await import("./src/app/api/health/route.ts");
      assert.equal(typeof mod.GET, "function", "src/app/api/health/route.ts must export GET");
      const res = await mod.GET(new Request("http://localhost/api/health"));
      assert.equal(res.status, 200, "healthy /api/health must return 200");
      assert.match(res.headers.get("content-type") ?? "", /application\\/json/i);
      const text = await res.text();
      assert.deepEqual(JSON.parse(text), { status: "ok", database: "ok" });
      assert.doesNotMatch(text, /stack|scrypt|harbourline_session|demo1234/i);
      assert.match(res.headers.get("cache-control") ?? "", /no-store/i, "health response must not be cached");
    `;
    runTsxCheck(healthyCode, {
      label: "AC-38 healthy /api/health",
      env: { DATABASE_PATH: healthyDbPath },
    });

    // Make DATABASE_PATH point at a directory so SQLite opening/probing fails.
    mkdirSync(unopenableDbPath, { recursive: true });
    const failedCode = `
      import assert from "node:assert/strict";
      const mod = await import("./src/app/api/health/route.ts");
      const res = await mod.GET(new Request("http://localhost/api/health"));
      assert.equal(res.status, 503, "unavailable DB must make /api/health return 503");
      assert.match(res.headers.get("content-type") ?? "", /application\\/json/i);
      const text = await res.text();
      assert.deepEqual(JSON.parse(text), { status: "error", database: "unavailable" });
      assert.doesNotMatch(text, /SuperSecretHealthValue|stack|Error:|scrypt|harbourline_session/i);
      assert.ok(!text.includes(${JSON.stringify(unopenableDbPath)}), "health 503 must not leak filesystem paths");
    `;
    runTsxCheck(failedCode, {
      label: "AC-38 failing /api/health",
      env: {
        DATABASE_PATH: unopenableDbPath,
        BOOTSTRAP_MANAGER_PASSWORD: "SuperSecretHealthValue",
      },
    });
  } finally {
    cleanupDir(healthyDir);
    cleanupDir(failedDir);
  }
});

test("AC-38: deployment docs explain clean production bootstrap, env names and no demo seed in production", () => {
  assertRepoFile(
    "docs/CLOUDFLARE_DEPLOYMENT.md",
    "Phase 7 requires deployment/runbook docs at docs/CLOUDFLARE_DEPLOYMENT.md",
  );
  const runbook = readText("docs/CLOUDFLARE_DEPLOYMENT.md");
  for (const token of [
    "BOOTSTRAP_MANAGER_EMAIL",
    "BOOTSTRAP_MANAGER_PASSWORD",
    "BOOTSTRAP_MANAGER_PASSWORD_HASH",
    "npm run bootstrap:manager",
    "demo1234",
    "db:reset",
  ]) {
    assert.ok(runbook.includes(token), `docs/CLOUDFLARE_DEPLOYMENT.md must document ${token}`);
  }
  const runbookFlat = runbook.replace(/\s+/g, " ");
  assert.match(
    runbookFlat,
    /production[^.]*(?:never|no|not|forbidden|must not)[^.]*(?:demo seed|demo accounts?)/i,
    "runbook must state production never uses the demo seed/demo accounts",
  );
  assert.match(
    runbookFlat,
    /production[^.]*(?:never|no|not|forbidden|must not)[^.]*(?:lowercase\s+)?`?demo1234`?/i,
    "runbook must state production never contains lowercase demo1234 accounts",
  );
  assert.match(
    runbookFlat,
    /board[- ]approved.{0,300}Demo1234|Demo1234.{0,300}board[- ]approved/i,
    "runbook must document the Board-approved Demo1234 provisioning exception",
  );
  assert.match(runbook, /bootstrap[^\n]*(?:second|existing|already)[^\n]*(?:manager|refus)/i, "runbook must document bootstrap refusal on existing manager/second run");
});
