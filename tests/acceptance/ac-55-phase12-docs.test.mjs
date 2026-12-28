import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readText, repoPath } from "./helpers.mjs";
import { assertNoLiteralSecrets, readRepoText } from "./phase7-helpers.mjs";

// AC-55: Phase 12 documentation and release consistency. README covers the six
// shift areas/colours, inline manager area management with reassignment, the
// cost formula/display, drag-and-drop + accessible Assign fallback + overwrite
// confirmation and the migration note; docs/CLOUDFLARE_DEPLOYMENT.md documents
// migration 006 (in-place legacy rename, Birthday Party/7D additions, preserved
// ids/references/custom areas, safe fresh DB, updated bootstrap/provisioning
// baseline names, no new secrets); AGENTS.md layout notes are updated; planning
// docs are consistent and no secrets/hashes are committed.

const SCRYPT_LITERAL = /scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}/;

test("AC-55: README documents six areas/colours, inline area management with reassignment, cost formula/display, drag-and-drop + Assign fallback + overwrite confirmation and migration note", () => {
  const readme = readText("README.md");
  const flat = readme.replace(/\s+/g, " ");
  assertNoLiteralSecrets(readme, "README.md");
  assert.doesNotMatch(readme, SCRYPT_LITERAL, "README.md must not contain committed password hashes");

  for (const token of [
    "Manager/Supervisor",
    "Retail",
    "Birthday Party",
    "Reception and 7D Cinema",
    "Guest Experience",
    "7D",
  ]) {
    assert.ok(readme.includes(token), `README.md must document the shift area ${token}`);
  }
  for (const colour of ["#40406d", "#ba4993", "#d97706", "#108f6e", "#1f77bc", "#7c3aed"]) {
    assert.ok(
      readme.toLowerCase().includes(colour),
      `README.md must document the seeded area colour ${colour}`,
    );
  }
  assert.match(readme, /Manage shift areas/i, "README.md must name the Manage shift areas control");
  assert.match(flat, /reassign|replacement/i, "README.md must document area delete with reassignment/replacement");
  assert.match(flat, /atomic/i, "README.md must state area replacement+delete is atomic");
  assert.match(flat, /Math\.round|rounded/i, "README.md must document the cost rounding formula");
  assert.match(flat, /durationMinutes|duration minutes|paid hours/i, "README.md must document paid duration in the cost formula");
  assert.match(flat, /hourly rate|hourlyRate/i, "README.md must document employee current hourly rate in the cost formula");
  assert.match(flat, /daily/i, "README.md must document daily cost");
  assert.match(flat, /weekly/i, "README.md must document weekly cost");
  assert.match(flat, /AUD|\$/i, "README.md must document AUD cost display");
  assert.match(flat, /drag(?:-and-drop| and drop)?/i, "README.md must document desktop drag-and-drop assignment");
  assert.match(flat, /Assign/ , "README.md must document the accessible Assign fallback");
  assert.match(flat, /overwrite|confirm(?:ation)?/i, "README.md must document overwrite confirmation for filled shifts");
  assert.match(flat, /accessible|keyboard/i, "README.md must document the accessible non-drag fallback");
  assert.match(flat, /006_phase12_schedule_areas|migration 006/i, "README.md must document the Phase 12 migration");
  assert.match(flat, /in[ -]place|preserv/i, "README.md migration note must explain in-place/preserving upgrade");
});

test("AC-55: Cloudflare runbook documents migration 006 rename/addition preservation, fresh DB safety and updated bootstrap/provisioning baseline names without secrets", () => {
  const runbook = readText("docs/CLOUDFLARE_DEPLOYMENT.md");
  const flat = runbook.replace(/\s+/g, " ");
  assertNoLiteralSecrets(runbook, "docs/CLOUDFLARE_DEPLOYMENT.md");
  assert.doesNotMatch(runbook, SCRYPT_LITERAL, "runbook must not contain committed password hashes");

  assert.ok(
    runbook.includes("006_phase12_schedule_areas") || /migration 006/i.test(runbook),
    "runbook must document migration 006_phase12_schedule_areas.sql",
  );
  for (const token of ["Manager/Supervisor", "Reception and 7D Cinema", "Birthday Party", "7D"]) {
    assert.ok(runbook.includes(token), `runbook must document the updated area baseline name ${token}`);
  }
  assert.match(flat, /in[ -]place|renam/i, "runbook must explain in-place legacy area renaming");
  assert.match(flat, /preserv/i, "runbook must state ids/references/custom areas are preserved");
  assert.match(flat, /custom area/i, "runbook must mention custom area preservation");
  assert.match(flat, /fresh|empty/i, "runbook must state migration 006 is safe on a fresh/empty database");
  assert.match(flat, /bootstrap/i, "runbook must document fresh bootstrap creating the six areas");
  assert.match(flat, /provision:staff/, "runbook must document updated provision:staff baseline alignment");
  assert.match(flat, /no new (?:credential|secret)|without (?:new )?(?:credential|secret)/i, "runbook must state no new secrets/credentials are needed");
});

test("AC-55: AGENTS layout notes, planning documents and changed docs contain no committed secrets or password hashes", () => {
  const agents = readText("AGENTS.md");
  assert.match(agents, /006_phase12_schedule_areas|001[^0-9]+006/, "AGENTS.md migrations/notes must be updated for migration 006");
  assertNoLiteralSecrets(agents, "AGENTS.md");
  assert.doesNotMatch(agents, SCRYPT_LITERAL, "AGENTS.md must not contain committed password hashes");

  const spec = readText("SPEC.md");
  for (const id of ["AC-51", "AC-52", "AC-53", "AC-54", "AC-55"]) {
    assert.ok(spec.includes(id), `SPEC.md must contain ${id}`);
  }
  assert.match(readText("ROADMAP.md"), /Phase 12/, "ROADMAP.md must contain Phase 12");
  assert.match(readText("ANSWERS.md"), /Q-015/, "ANSWERS.md must contain Q-015");
  assert.match(readText("MAP.md"), /RYA-84|Phase 12/, "MAP.md must reference RYA-84/Phase 12");
  const tasks = readText("TASKS.md");
  assert.match(tasks, /Phase 12/, "TASKS.md must contain Phase 12 progress/plan");
  assert.match(
    tasks,
    /Phase 12 acceptance contract \(adopted at \/acceptance, 2026-12-28\)/,
    "TASKS.md must contain the Phase 12 acceptance contract heading adopted at /acceptance",
  );

  for (const relPath of [
    "README.md",
    "docs/CLOUDFLARE_DEPLOYMENT.md",
    "AGENTS.md",
    "src/lib/seed.ts",
    "src/lib/bootstrap.ts",
    "src/lib/provision-staff.ts",
    "src/lib/schedule-cost.ts",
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
