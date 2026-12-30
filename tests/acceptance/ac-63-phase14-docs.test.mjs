import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readText, repoPath, trackedFiles } from "./helpers.mjs";
import { assertNoLiteralSecrets, readRepoText } from "./phase7-helpers.mjs";

// AC-63: Phase 14 documentation/regression consistency. README covers the
// manager-only Pay Categories page/API, default categories/rates, mass
// assignment/move/unassignment, deletion replacement/unassign/last-category
// rules, category-driven Staff/Schedule cost/Payroll behavior and migration
// 008. docs/CLOUDFLARE_DEPLOYMENT.md covers migration 008 (fresh-empty safety,
// existing-baseline default inserts, existing staff unassigned/unchanged
// hourly rates, forward-only rollback) and updated bootstrap/provisioning/live
// verification. AGENTS.md migrations/layout notes mention
// 008_phase14_pay_categories; planning docs carry Phase 14/AC-59..AC-63 and
// the acceptance contract; no committed secrets/hashes/generated DB files.

const SCRYPT_LITERAL = /scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}/;

test("AC-63 README documents Pay Categories page/API, defaults/rates, mass assignment/unassignment, deletion rules, category-driven Staff/Schedule/Payroll behavior and migration 008", () => {
  const readme = readText("README.md");
  const flat = readme.replace(/\s+/g, " ");
  assertNoLiteralSecrets(readme, "README.md");
  assert.doesNotMatch(readme, SCRYPT_LITERAL, "README.md must not contain committed password hashes");

  assert.match(flat, /Pay Categories/i, "README must document the Pay Categories feature/page");
  assert.ok(flat.includes("/pay-categories"), "README must document the /pay-categories manager route");
  assert.ok(flat.includes("/api/pay-categories"), "README must document the /api/pay-categories API");
  assert.match(flat, /manager-only|managers? only/i, "README must state Pay Categories is manager-only");
  for (const name of ["Casual", "Part-time(Employees)", "Part-time(Managers)"]) {
    assert.ok(readme.includes(name), `README must document the default category "${name}"`);
  }
  for (const rate of ["$33.05", "$46.00", "$72.00"]) {
    assert.ok(readme.includes(rate), `README must document default Casual rate ${rate}`);
  }
  assert.match(flat, /Normal/i, "README must document Normal rate/day type");
  assert.match(flat, /Sunday/i, "README must document Sunday rate/day type");
  assert.match(flat, /Public holiday/i, "README must document Public holiday rate/day type");
  assert.match(flat, /Saturday[^.]{0,80}(?:uses? )?(?:the )?Normal|Normal[^.]{0,80}Saturday/i, "README must document Saturday uses the Normal rate");
  assert.match(flat, /mass[- ]?assign|tick(?:ed|ing)? (?:employees|staff)|assign employees/i, "README must document mass employee assignment");
  assert.match(flat, /one category per employee|at most one category|single category/i, "README must document one category per employee");
  assert.match(flat, /unassign/i, "README must document unassignment behavior");
  assert.match(flat, /Leaving employees unassigned|Leave employees unassigned|leave them unassigned/i, "README must document explicit leave-unassigned deletion option");
  assert.match(flat, /replacement category|reassign(?:ed|ing)? .*category/i, "README must document deletion replacement category behavior");
  assert.match(flat, /last (?:remaining )?category/i, "README must document last-category deletion guard");
  assert.match(flat, /aggregates?|source of truth|derived/i, "README must explain category rates drive assigned staff hourly rate");
  assert.match(flat, /Staff/i, "README must document Staff page category/read-only rate behavior");
  assert.match(flat, /read-only|disabled/i, "README must document the read-only/disabled derived hourly rate for assigned Staff");
  assert.match(flat, /Schedule/i, "README must document category rates in Schedule cost");
  assert.match(flat, /Payroll/i, "README must document category rates in Payroll");
  assert.match(flat, /overtime/i, "README must document global overtime rules applying on top of category day rates");
  assert.match(flat, /uncategorized/i, "README must document uncategorized staff keep existing behavior");
  assert.match(flat, /008_phase14_pay_categories|migration 008/i, "README must document migration 008");
  assert.match(flat, /existing (?:staff|employees)[^.]{0,160}(?:unassigned|no category)|unassigned[^.]{0,160}existing (?:staff|employees)/i, "README must document existing staff remain unassigned after migration/seed");
});

test("AC-63 Cloudflare runbook documents migration 008 fresh-empty/baseline insert/unassigned-staff/rate preservation/forward-only rollback and bootstrap/provisioning/live verification", () => {
  const runbook = readText("docs/CLOUDFLARE_DEPLOYMENT.md");
  const flat = runbook.replace(/\s+/g, " ");
  assertNoLiteralSecrets(runbook, "docs/CLOUDFLARE_DEPLOYMENT.md");
  assert.doesNotMatch(runbook, SCRYPT_LITERAL, "runbook must not contain committed password hashes");

  assert.ok(runbook.includes("008_phase14_pay_categories"), "runbook must document migration 008_phase14_pay_categories.sql");
  assert.match(flat, /migration 008/i, "runbook must mention migration 008");
  assert.match(flat, /pay_categories/i, "runbook must mention the pay_categories table");
  assert.match(flat, /employee_profiles\.pay_category_id|pay_category_id/i, "runbook must mention employee_profiles.pay_category_id");
  assert.match(flat, /fresh|empty/i, "runbook must state migration 008 is safe on a fresh/empty database (inserts zero default rows)");
  assert.match(flat, /baseline business|business row exists|existing business/i, "runbook must explain defaults are inserted only when the baseline business row exists");
  assert.match(flat, /exactly three|three default|Casual[^.]{0,120}Part-time\(Employees\)/i, "runbook must document the three default categories on existing baselines");
  assert.match(flat, /Casual[^.]{0,80}3305|3305[^.]{0,80}Casual|\$33\.05/i, "runbook must document Casual 3305/4600/7200 rates");
  assert.match(flat, /existing (?:staff|employees|profiles)[^.]{0,160}(?:unassigned|no (?:pay )?category|NULL)|(?:unassigned|no (?:pay )?category|NULL)[^.]{0,160}existing (?:staff|employees|profiles)/i, "runbook must state existing staff stay unassigned after migration 008");
  assert.match(flat, /(?:unchanged|not changed|no change|never (?:change|alter)s?)[^.]{0,120}hourly.?rate|hourly.?rate[^.]{0,120}(?:unchanged|not changed|no change|never (?:change|alter)s?)/i, "runbook must state existing staff hourly rates are unchanged");
  assert.match(flat, /forward[- ]only/i, "runbook must document forward-only migration/rollback policy for 008");
  assert.match(flat, /rollback/i, "runbook must include rollback guidance for migration 008");
  assert.match(flat, /bootstrap/i, "runbook must document fresh bootstrap creating the same defaults");
  assert.match(flat, /provision:staff/i, "runbook must document provision:staff compatibility (unassigned accounts/rates unchanged)");
  assert.match(flat, /live verification|live smoke|smoke:live/i, "runbook must document updated live verification/D1 checks");
  assert.match(flat, /24 (?:existing )?(?:staff|profiles|accounts)|24-account/i, "runbook must document the 24 production staff D1 verification");
  assert.match(flat, /no new (?:credential|secret)|without (?:new )?(?:credential|secret)|no new secrets/i, "runbook must state no new secrets/credentials are needed for migration 008");
});

test("AC-63 AGENTS/flagship docs consistency: migration/layout notes mention 008, Phase 14 planning/contract present and no secrets/hashes/generated DB files are committed", () => {
  const agents = readText("AGENTS.md");
  assert.ok(
    agents.includes("008_phase14_pay_categories"),
    "AGENTS.md migrations/layout notes must mention 008_phase14_pay_categories",
  );
  assertNoLiteralSecrets(agents, "AGENTS.md");
  assert.doesNotMatch(agents, SCRYPT_LITERAL, "AGENTS.md must not contain committed password hashes");

  const spec = readText("SPEC.md");
  for (const id of ["AC-59", "AC-60", "AC-61", "AC-62", "AC-63"]) {
    assert.ok(spec.includes(id), `SPEC.md must contain ${id}`);
  }
  assert.match(readText("ROADMAP.md"), /Phase 14/, "ROADMAP.md must contain Phase 14");
  assert.match(readText("ANSWERS.md"), /Q-017/, "ANSWERS.md must contain Q-017");
  assert.match(readText("MAP.md"), /RYA-99|Phase 14/, "MAP.md must reference RYA-99/Phase 14");
  const tasks = readText("TASKS.md");
  assert.match(tasks, /Phase 14/, "TASKS.md must contain Phase 14 plan/progress");
  assert.match(
    tasks,
    /Phase 14 acceptance contract \(adopted at \/acceptance, 2026-12-30\)/,
    "TASKS.md must contain the Phase 14 acceptance contract heading adopted at /acceptance",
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
    "src/lib/schedule-cost.ts",
    "src/lib/payroll.ts",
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

  for (const file of ["migrations/008_phase14_pay_categories.sql", "src/lib/pay-categories-store.ts"]) {
    assert.ok(existsSync(repoPath(file)), `Phase 14 requires ${file} to exist for docs consistency`);
  }
  const tracked = trackedFiles();
  for (const file of tracked) {
    assert.doesNotMatch(
      file,
      /\.(?:db|sqlite|sqlite3)$|\.db-(?:wal|shm)$|^\.env(?:\.|$)|^\.pipeline\//,
      `generated database, secret env or pipeline files must not be committed (${file})`,
    );
  }
});
