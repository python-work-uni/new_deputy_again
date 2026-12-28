import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readText, repoPath } from "./helpers.mjs";
import { assertNoLiteralSecrets, readRepoText } from "./phase7-helpers.mjs";

// AC-58: Phase 13 documentation/regression consistency. README covers the
// employee-strip assigned-hours counter rules/format (desktop only, viewed
// Monday-Sunday week, paid hours minus unpaid breaks, draft+published assigned,
// open/leave/unavailable excluded, location filter scope, two-decimal X.XX hrs
// with rounding) and the single Digipark Sydney baseline location plus manager
// adding locations in Settings. docs/CLOUDFLARE_DEPLOYMENT.md covers migration
// 007 behavior (legacy two-location consolidation, references moved, custom
// locations/areas preserved, safe fresh/already-migrated/forward-only rollback
// note) and updated bootstrap/provisioning baseline/live verification. AGENTS.md
// layout/migrations note updated; planning docs consistent; no secrets/hashes
// committed.

const SCRYPT_LITERAL = /scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}/;

test("AC-58: README documents the employee-strip assigned-hours counter rules/format and the single Digipark Sydney baseline with Settings location management", () => {
  const readme = readText("README.md");
  const flat = readme.replace(/\s+/g, " ");
  assertNoLiteralSecrets(readme, "README.md");
  assert.doesNotMatch(readme, SCRYPT_LITERAL, "README.md must not contain committed password hashes");

  // Assigned-hours counter rules and exact display format.
  assert.match(flat, /assigned[ -]?hours|hours counter/i, "README must document the assigned-hours counter");
  assert.match(flat, /desktop/i, "README must document that the counter is desktop-only");
  assert.match(flat, /employee strip|employee-list|drag(?:-and-drop| and drop)?/i, "README must describe the desktop employee strip");
  assert.match(flat, /viewed week|week (?:currently )?shown|current(?:ly)? (?:viewed|shown) week|Monday[–-]Sunday/i, "README must document the viewed Monday-Sunday week scope");
  assert.match(flat, /paid (?:hours|duration|time|minutes)/i, "README must document paid hours basis");
  assert.match(flat, /break/i, "README must document unpaid break subtraction");
  assert.match(flat, /draft/i, "README must document draft shifts count");
  assert.match(flat, /published/i, "README must document published shifts count");
  assert.match(flat, /open|unassigned/i, "README must document exclusion of open/unassigned shifts");
  assert.match(flat, /leave/i, "README must document exclusion of leave");
  assert.match(flat, /location filter|All locations/i, "README must document location filter scoping");
  assert.match(flat, /0\.00 hrs/, "README must show the 0.00 hrs example");
  assert.match(flat, /7\.67 hrs|7\.50 hrs/, "README must show the partial-hour rounding examples");
  assert.match(flat, /two decimal|2 decimal|nearest 0\.01|hundredth/i, "README must document two-decimal/nearest-0.01 rounding");
  assert.match(flat, /hrs/i, "README must document the hrs suffix");

  // Single baseline location and manager-addable locations.
  assert.ok(readme.includes("Digipark Sydney"), "README must document the single Digipark Sydney baseline location");
  assert.match(flat, /single (?:baseline )?location|one (?:baseline )?location|only one location/i, "README must state there is a single baseline location");
  assert.match(flat, /Kestrel Pavilion/, "README must keep documenting the Kestrel Pavilion business name");
  assert.match(flat, /Settings\s*(?:→|->|>)\s*Locations/i, "README must document manager location management in Settings -> Locations");
  assert.match(flat, /add (?:a |new )?location|Add location/i, "README must document manager ability to add locations");
  assert.match(flat, /007_phase13_location|migration 007/i, "README must document the Phase 13 migration");
  assert.match(flat, /North Quay/i, "README migration note must describe legacy North Quay consolidation");
  assert.doesNotMatch(
    flat,
    /with locations?\s+\*?\*?Kestrel Pavilion\*?\*?\s+and\s+\*?\*?North Quay/i,
    "README must not present the legacy two-location baseline as current seeded locations",
  );
});

test("AC-58: Cloudflare runbook documents migration 007 consolidation/preservation/fresh/already-migrated/forward-only behavior and updated bootstrap/provisioning baseline", () => {
  const runbook = readText("docs/CLOUDFLARE_DEPLOYMENT.md");
  const flat = runbook.replace(/\s+/g, " ");
  assertNoLiteralSecrets(runbook, "docs/CLOUDFLARE_DEPLOYMENT.md");
  assert.doesNotMatch(runbook, SCRYPT_LITERAL, "runbook must not contain committed password hashes");

  assert.ok(
    runbook.includes("007_phase13_location") || /migration 007/i.test(runbook),
    "runbook must document migration 007_phase13_location.sql",
  );
  assert.ok(runbook.includes("Digipark Sydney"), "runbook must document the Digipark Sydney baseline location");
  assert.ok(runbook.includes("North Quay") && runbook.includes("Kestrel Pavilion"), "runbook must describe the legacy Kestrel Pavilion/North Quay two-location consolidation");
  assert.match(flat, /(?:move|reassign|transfer)s? (?:all )?references|references (?:are )?moved/i, "runbook must state references are moved to the primary location");
  for (const table of ["employee_profiles", "shifts", "clock_sessions", "timesheet_entries", "shift_offers"]) {
    assert.ok(runbook.includes(table), `runbook must mention the ${table} location references (or all five referencing tables)`);
  }
  assert.match(flat, /in[ -]place|renam/i, "runbook must explain in-place primary rename");
  assert.match(flat, /preserv/i, "runbook must state ids/address/state/custom data are preserved");
  assert.match(flat, /custom location/i, "runbook must mention custom location preservation");
  assert.match(flat, /custom area/i, "runbook must mention custom area preservation");
  assert.match(flat, /fresh|empty/i, "runbook must state migration 007 is safe on a fresh/empty database");
  assert.match(flat, /already[ -](?:migrated|consolidated)|idempotent|no-op/i, "runbook must state already-consolidated DBs are a safe no-op");
  assert.match(flat, /forward[ -]only/i, "runbook must document forward-only migration/rollback behavior");
  assert.match(flat, /rollback/i, "runbook must include rollback guidance for migration 007");
  assert.match(flat, /bootstrap/i, "runbook must document updated fresh bootstrap baseline");
  assert.match(flat, /provision:staff/, "runbook must document updated provision:staff baseline alignment");
  assert.match(flat, /live verification|live smoke|smoke:live/i, "runbook must document updated live verification");
  assert.match(flat, /no new (?:credential|secret)|without (?:new )?(?:credential|secret)|no new secrets/i, "runbook must state no new secrets/credentials are needed");
});

test("AC-58: AGENTS layout/migrations notes, planning documents and changed docs contain no committed secrets or password hashes", () => {
  const agents = readText("AGENTS.md");
  assert.match(
    agents,
    /007_phase13_location|001[^0-9]+007|migrations[^.]*007/i,
    "AGENTS.md migrations/layout notes must be updated for migration 007",
  );
  assertNoLiteralSecrets(agents, "AGENTS.md");
  assert.doesNotMatch(agents, SCRYPT_LITERAL, "AGENTS.md must not contain committed password hashes");

  const spec = readText("SPEC.md");
  for (const id of ["AC-56", "AC-57", "AC-58"]) {
    assert.ok(spec.includes(id), `SPEC.md must contain ${id}`);
  }
  assert.match(readText("ROADMAP.md"), /Phase 13/, "ROADMAP.md must contain Phase 13");
  assert.match(readText("ANSWERS.md"), /Q-016/, "ANSWERS.md must contain Q-016");
  assert.match(readText("MAP.md"), /RYA-95|Phase 13/, "MAP.md must reference RYA-95/Phase 13");
  const tasks = readText("TASKS.md");
  assert.match(tasks, /Phase 13/, "TASKS.md must contain Phase 13 progress/plan");
  assert.match(
    tasks,
    /Phase 13 acceptance contract \(adopted at \/acceptance, 2026-12-28\)/,
    "TASKS.md must contain the Phase 13 acceptance contract heading adopted at /acceptance",
  );

  for (const relPath of [
    "README.md",
    "docs/CLOUDFLARE_DEPLOYMENT.md",
    "AGENTS.md",
    "SPEC.md",
    "ROADMAP.md",
    "ANSWERS.md",
    "MAP.md",
    "src/lib/seed.ts",
    "src/lib/bootstrap.ts",
    "src/lib/provision-staff.ts",
    "src/lib/schedule-hours.ts",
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
});
