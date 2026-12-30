import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import {
  readText,
  repoPath,
  trackedFiles,
} from "./helpers.mjs";
import {
  assertNoLiteralSecrets,
  assertRepoFile,
  readRepoText,
} from "./phase7-helpers.mjs";

// AC-69: documentation/regression consistency for Phase 15. README covers the
// Default Week Template defaults/editing, Load default shifts behavior/dedupe/
// no auto-create, Copy previous week modes/conflict handling, one-click clone
// as unassigned draft, empty-slot visual/draft quick delete/compact actions,
// publish-all safeguard modes, new manager-only APIs/RBAC and migration 009.
// docs/CLOUDFLARE_DEPLOYMENT.md covers migration 009 (fresh-empty safety,
// existing baseline default slot inserts, custom area preservation, forward-
// only rollback, live verification). AGENTS.md mentions
// 009_phase15_week_shift_templates and the schedule workflow APIs/routes.
// Planning docs carry Phase 15/AC-64..AC-69/Q-018/contract. No committed
// secrets, password hashes, generated DBs or skip/only test markers; the
// service worker still never caches/queues new mutations.

const SCRYPT_LITERAL = /scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}/;

test("AC-69 README documents Default Week Template defaults/editing, Load default shifts dedupe/no auto-create, Copy previous week modes/conflicts, one-click clone, empty-slot/draft delete/compact actions, publish-all safeguard modes, APIs/RBAC and migration 009", () => {
  const readme = readText("README.md");
  const flat = readme.replace(/\s+/g, " ");
  assertNoLiteralSecrets(readme, "README.md");
  assert.doesNotMatch(readme, SCRYPT_LITERAL, "README.md must not contain committed password hashes");

  assert.match(flat, /Default Week Template/i, "README must document the Default Week Template");
  assert.match(flat, /week_template_slots/i, "README must mention the week_template_slots table");
  assert.ok(readme.includes("/api/week-template"), "README must document the /api/week-template API");
  assert.ok(readme.includes("/api/schedule/load-defaults"), "README must document the /api/schedule/load-defaults API");
  assert.ok(readme.includes("/api/schedule/copy-week"), "README must document the /api/schedule/copy-week API");
  assert.match(readme, /\/api\/shifts\/\{id\}\/clone|\/api\/shifts\/[^/\s]+\/clone|POST \/api\/shifts[^\n]*\/clone/i, "README must document the clone API route");
  assert.ok(readme.includes("/api/shifts/publish-all"), "README must document the publish-all API route");
  assert.match(flat, /manager-only|managers? only/i, "README must state the new schedule workflow APIs/UI are manager-only");
  assert.match(flat, /401|unauthenticated/i, "README must document unauthenticated 401 behavior");
  assert.match(flat, /403|employee/i, "README must document employee 403 behavior");
  assert.match(flat, /009_phase15_week_shift_templates|migration 009/i, "README must document migration 009");

  for (const name of [
    "Manager/Supervisor",
    "Retail",
    "Birthday Party",
    "Reception and 7D Cinema",
    "Guest Experience",
    "7D",
  ]) {
    assert.ok(readme.includes(name), `README must document the default template area ${name}`);
  }
  for (const token of ["09:00", "17:00", "10:00", "16:00"]) {
    assert.ok(readme.includes(token), `README must document default template time ${token}`);
  }
  assert.match(flat, /Mon[–-]Fri|Monday[–-]Friday/i, "README must document weekday-only default pattern");
  assert.match(flat, /Fri[–-]Sun|Friday[–-]Sunday/i, "README must document weekend-only default pattern");
  assert.match(flat, /week template|Week template/i, "README must document editing the Week template");
  assert.match(flat, /custom area/i, "README must document custom areas may define template slots");
  assert.match(flat, /Load default shifts/i, "README must document Load default shifts");
  assert.match(flat, /no auto[- ]?creat|never auto[- ]?creat|does not auto[- ]?creat|not auto[- ]?creat/i, "README must document that browsing/navigating weeks never auto-creates shifts");
  assert.match(flat, /dedupe|duplicate|skip(?:s|ped)? existing|exact[- ]slot/i, "README must document load/copy exact-slot dedupe/skip");
  assert.match(flat, /unassigned/i, "README must document unassigned draft creation");
  assert.match(flat, /Copy previous week/i, "README must document Copy previous week");
  assert.match(flat, /Slots only/i, "README must document Slots only mode");
  assert.match(flat, /Include assigned staff/i, "README must document Include assigned staff mode");
  assert.match(flat, /inactive/i, "README must document inactive copy conflict reason");
  assert.match(flat, /leave/i, "README must document leave copy conflict reason");
  assert.match(flat, /conflict/i, "README must document hard-conflict copy reason");
  assert.match(flat, /clone/i, "README must document one-click clone");
  assert.match(flat, /same[- ]date|same date/i, "README must document clone keeps the same date");
  assert.match(flat, /employeeId:\s*null|unassigned.{0,80}draft|draft.{0,80}unassigned/i, "README must document clone creates unassigned draft");
  assert.match(flat, /hasLinkedTimesheets|linked timesheet/i, "README must document hasLinkedTimesheets/linked-timesheet guard");
  assert.match(flat, /empty[- ]slot/i, "README must document empty-slot card styling");
  assert.match(flat, /data-empty-slot/i, "README must document data-empty-slot attribute");
  assert.match(flat, /quick delete|one-click delete|draft delete|Delete button/i, "README must document draft quick delete");
  assert.match(flat, /compact/i, "README must document compact desktop actions");
  assert.match(flat, /Publish all drafts/i, "README must document Publish all drafts safeguard");
  assert.match(flat, /Publish assigned shifts only/i, "README must document the assigned-only publish-all option");
  assert.match(flat, /assigned_and_delete_unassigned/i, "README must document assigned_and_delete_unassigned mode");
  assert.match(flat, /"all"|`all`|Publish all/i, "README must document the all mode");
  assert.match(flat, /safe default|defaults? (?:safely )?to .?assigned|omitted mode/i, "README must document omitted mode defaults safely to assigned");
  assert.match(flat, /Open shifts?/i, "README must document unassigned drafts publish as Open only under explicit all mode");
});

test("AC-69 Cloudflare runbook documents migration 009 week_template_slots fresh-empty/baseline defaults/custom area/data preservation/split-statement parity/forward-only rollback/live verification", () => {
  const runbook = readText("docs/CLOUDFLARE_DEPLOYMENT.md");
  const flat = runbook.replace(/\s+/g, " ");
  assertNoLiteralSecrets(runbook, "docs/CLOUDFLARE_DEPLOYMENT.md");
  assert.doesNotMatch(runbook, SCRYPT_LITERAL, "runbook must not contain committed password hashes");

  assert.ok(runbook.includes("009_phase15_week_shift_templates"), "runbook must document migration 009_phase15_week_shift_templates.sql");
  assert.match(flat, /migration 009/i, "runbook must mention migration 009");
  assert.match(flat, /week_template_slots/i, "runbook must mention the week_template_slots table");
  assert.match(flat, /fresh|empty/i, "runbook must explain migration 009 fresh-empty behavior");
  assert.match(flat, /zero|inserts? nothing|no (?:default )?(?:slot )?rows/i, "runbook must state fresh empty schema inserts zero slot rows");
  assert.match(flat, /baseline business|business row exists|existing business/i, "runbook must explain baseline-guarded default slot inserts");
  assert.match(flat, /six (?:default|seeded)|exactly six/i, "runbook must document the six default template slots inserted on existing baselines");
  assert.match(flat, /Manager\/Supervisor/i, "runbook must reference baseline template area names");
  assert.match(flat, /custom area/i, "runbook must state custom areas receive no seeded slots/preserved");
  assert.match(flat, /preserv/i, "runbook must state existing data/custom areas are preserved");
  assert.match(flat, /duplicate|idempotent|re-?apply|re-?run/i, "runbook must document duplicate-safe re-application");
  assert.match(flat, /split[- ]statement|D1 batch|db\.exec/i, "runbook must document split-statement D1 batch parity");
  assert.match(flat, /forward[- ]only/i, "runbook must document forward-only migration policy for 009");
  assert.match(flat, /rollback/i, "runbook must include rollback guidance for migration 009");
  assert.match(flat, /live verification|live smoke|smoke:live/i, "runbook must document updated live verification");
  assert.match(flat, /no new (?:credential|secret)|without (?:new )?(?:credential|secret)|no new secrets/i, "runbook must state no new secrets/credentials are needed for migration 009");
});

test("AC-69 AGENTS/flagship/planning docs consistency: migration 009 + schedule workflow routes, Phase 15 planning/contract present, no secrets/hashes/generated DB files and no skip/only test markers", () => {
  const agents = readText("AGENTS.md");
  assert.ok(agents.includes("009_phase15_week_shift_templates"), "AGENTS.md migrations/layout notes must mention 009_phase15_week_shift_templates");
  for (const token of [
    "/api/week-template",
    "/api/schedule/load-defaults",
    "/api/schedule/copy-week",
    "/clone",
    "/api/shifts/publish-all",
  ]) {
    assert.ok(agents.includes(token), `AGENTS.md layout/route notes must mention ${token}`);
  }
  assertNoLiteralSecrets(agents, "AGENTS.md");
  assert.doesNotMatch(agents, SCRYPT_LITERAL, "AGENTS.md must not contain committed password hashes");

  const spec = readText("SPEC.md");
  for (const id of ["AC-64", "AC-65", "AC-66", "AC-67", "AC-68", "AC-69"]) {
    assert.ok(spec.includes(id), `SPEC.md must contain ${id}`);
  }
  assert.match(readText("ROADMAP.md"), /Phase 15/, "ROADMAP.md must contain Phase 15");
  assert.match(readText("ANSWERS.md"), /Q-018/, "ANSWERS.md must contain Q-018");
  assert.match(readText("MAP.md"), /RYA-104|Phase 15/, "MAP.md must reference RYA-104/Phase 15");
  const tasks = readText("TASKS.md");
  assert.match(tasks, /Phase 15/, "TASKS.md must contain Phase 15 plan/progress");
  assert.match(
    tasks,
    /Phase 15 acceptance contract \(adopted at \/acceptance, 2026-12-30\)/,
    "TASKS.md must contain the Phase 15 acceptance contract heading adopted at /acceptance",
  );

  for (const relPath of [
    "README.md",
    "docs/CLOUDFLARE_DEPLOYMENT.md",
    "AGENTS.md",
    "SPEC.md",
    "ROADMAP.md",
    "ANSWERS.md",
    "MAP.md",
    "TASKS.md",
    "src/lib/seed.ts",
    "src/lib/bootstrap.ts",
    "src/lib/store.ts",
    "src/lib/schedule-store.ts",
  ]) {
    if (!existsSync(repoPath(relPath))) continue;
    const text = readRepoText(relPath);
    assertNoLiteralSecrets(text, relPath);
    assert.doesNotMatch(text, SCRYPT_LITERAL, `${relPath} must not contain a committed scrypt password hash`);
    assert.doesNotMatch(
      text,
      /CLOUDFLARE_API_TOKEN\s*=\s*["']?[A-Za-z0-9_-]{20,}["']?/,
      `${relPath} must not contain a committed Cloudflare API token value`,
    );
  }

  const tracked = trackedFiles();
  for (const file of tracked) {
    assert.doesNotMatch(file, /^\.pipeline\//, "tracked files must not include .pipeline/");
    assert.doesNotMatch(file, /\.(?:db|sqlite|sqlite3)$/i, `tracked files must not include generated database ${file}`);
    assert.doesNotMatch(file, /(?:^|\/)\.env(?:\.|$)/i, `tracked files must not include environment file ${file}`);
  }

  const skipOnlyPatterns = [
    /\b(?:test|it|describe)\.(?:skip|only)\s*\(/,
    /\.(?:skip|only)\s*\(/,
  ];
  const testFiles = [
    ...readdirSync(repoPath("tests/acceptance"))
      .filter((name) => name.endsWith(".mjs"))
      .map((name) => `tests/acceptance/${name}`),
    ...readdirSync(repoPath("e2e"))
      .filter((name) => name.endsWith(".spec.ts"))
      .map((name) => `e2e/${name}`),
  ];
  for (const relPath of testFiles) {
    const text = readRepoText(relPath);
    for (const pattern of skipOnlyPatterns) {
      assert.doesNotMatch(text, pattern, `${relPath} must not contain skip/only test markers`);
    }
  }
  assert.ok(testFiles.includes("e2e/38-phase15-schedule-ux.spec.ts"), "Phase 15 Playwright spec e2e/38-phase15-schedule-ux.spec.ts must exist");
});

test("AC-69 service worker: existing GET-only caching for schedule/calendar/timesheets is unchanged and new schedule mutations are never cached or queued offline", () => {
  assertRepoFile("public/sw.js", "Phase 15 keeps public/sw.js");
  const sw = readRepoText("public/sw.js");
  assert.match(
    sw,
    /const CACHEABLE_API_PATHS = \["\/api\/schedule", "\/api\/calendar", "\/api\/timesheets"\];/,
    "service worker CACHEABLE_API_PATHS must stay exactly schedule/calendar/timesheets GETs",
  );
  assert.match(
    sw,
    /if \(request\.method !== "GET"\) return;/,
    "service worker must bypass all non-GET mutation requests (no caching/queueing/replay)",
  );
  for (const forbidden of [
    "/api/week-template",
    "/api/schedule/load-defaults",
    "/api/schedule/copy-week",
    "/api/shifts/publish-all",
    "/clone",
  ]) {
    assert.ok(!sw.includes(forbidden), `service worker must not cache/queue new mutation endpoint ${forbidden}`);
  }
  assert.doesNotMatch(sw, /addEventListener\(\s*["']sync["']/, "service worker must not register background sync replay");
  assert.doesNotMatch(sw, /\bindexedDB\b|SyncManager/i, "service worker must not queue mutations in IndexedDB/background sync");
});
