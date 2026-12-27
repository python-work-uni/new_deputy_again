import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readText, repoPath } from "./helpers.mjs";
import { assertNoLiteralSecrets, readRepoText } from "./phase7-helpers.mjs";

// AC-50: Phase 11 documentation and release consistency: README and the
// Cloudflare runbook document confirmed self-service email/password changes
// with all-session sign-out, the fixed @digipark.com.au domain, blank last
// names, the Demo1234 Staff default vs lowercase demo1234 seed, and the
// Board-approved one-time atomic remote provisioning runbook without secrets.

const SCRYPT_LITERAL = /scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}/;

test("AC-50: README documents profile security changes, fixed domain, blank last names, Demo1234 default and provisioning command", () => {
  const readme = readText("README.md");
  const readmeFlat = readme.replace(/\s+/g, " ");
  assertNoLiteralSecrets(readme, "README.md");
  for (const token of ["@digipark.com.au", "Demo1234", "demo1234", "provision:staff", "--remote"]) {
    assert.ok(readme.includes(token), `README.md must document ${token}`);
  }
  assert.match(
    readmeFlat,
    /npm run provision:staff -- --remote/,
    "README.md must document the one-time provisioning command npm run provision:staff -- --remote",
  );
  assert.match(readmeFlat, /Change sign-in email/i, "README.md must document the Change sign-in email section");
  assert.match(readmeFlat, /Change password/i, "README.md must document the Change password section");
  assert.match(readmeFlat, /current password/i, "README.md must document current-password confirmation");
  assert.match(
    readmeFlat,
    /confirm(?:ation)? (?:dialog|in-app)|in-app confirmation/i,
    "README.md must document the explicit in-app confirmation dialog",
  );
  assert.match(
    readmeFlat,
    /all (?:active )?sessions|all sessions|all devices|every session/i,
    "README.md must document all-session/all-device sign-out after credential changes",
  );
  assert.match(readmeFlat, /redirect.{0,80}\/login|to \/login/i, "README.md must document redirecting to /login after a change");
  assert.match(readmeFlat, /blank last name|single-word/i, "README.md must document blank/single-word last names");
  assert.match(
    readmeFlat,
    /new(?:ly)? (?:created )?staff.{0,180}Demo1234|Demo1234.{0,180}new(?:ly)? (?:created )?staff|Staff[- ]creation.{0,180}Demo1234/i,
    "README.md must document that new Staff accounts default to Demo1234",
  );
  assert.match(
    readmeFlat,
    /seed(?:ed)?.{0,160}demo1234|demo1234.{0,160}seed/i,
    "README.md must keep documenting that seeded demo accounts use lowercase demo1234",
  );
  assert.doesNotMatch(readme, SCRYPT_LITERAL, "README.md must not contain committed password hashes");
});

test("AC-50: Cloudflare runbook documents one-time atomic remote provisioning, refusal/secret rules and Board-approved Demo1234 exception", () => {
  const runbook = readText("docs/CLOUDFLARE_DEPLOYMENT.md");
  const runbookFlat = runbook.replace(/\s+/g, " ");
  assertNoLiteralSecrets(runbook, "docs/CLOUDFLARE_DEPLOYMENT.md");
  for (const token of [
    "npm run provision:staff -- --remote",
    "npm run provision:staff -- --local",
    "CLOUDFLARE_API_TOKEN",
    "CLOUDFLARE_ACCOUNT_ID",
    "Demo1234",
    "demo1234",
    "db:reset",
  ]) {
    assert.ok(runbook.includes(token), `docs/CLOUDFLARE_DEPLOYMENT.md must document ${token}`);
  }
  assert.match(
    runbookFlat,
    /one[- ]time.{0,180}provision|provision.{0,180}one[- ]time/i,
    "runbook must describe provisioning as a one-time operation",
  );
  assert.match(runbookFlat, /atomic/i, "runbook must document atomic provisioning/rollback");
  assert.match(
    runbookFlat,
    /refus|second run|re-?run/i,
    "runbook must document refusal of a second run / conflicting baseline",
  );
  assert.match(
    runbookFlat,
    /never (?:print|prints|log|logs|commit|commits).{0,240}(?:password|hash|token|secret|credential)|(?:password|hash|token|secret|credential).{0,240}never (?:print|prints|log|logs|commit|commits)/i,
    "runbook must document that provisioning never prints/commits passwords, hashes, tokens or credentials",
  );
  assert.match(
    runbookFlat,
    /production[^.]*(?:never|no|not|forbidden|must not)[^.]*(?:demo seed|demo accounts?)/i,
    "runbook must keep stating production never runs the demo seed/demo accounts",
  );
  assert.match(
    runbookFlat,
    /production[^.]*(?:never|no|not|forbidden|must not)[^.]*(?:lowercase\s+)?`?demo1234`?/i,
    "runbook must keep stating production never contains lowercase demo1234 accounts",
  );
  assert.match(
    runbookFlat,
    /board[- ]approved.{0,400}Demo1234|Demo1234.{0,400}board[- ]approved/i,
    "runbook must document the Board-approved Demo1234 onboarding exception",
  );
  assert.match(
    runbookFlat,
    /lowercase.{0,80}demo1234/i,
    "runbook must call out the lowercase demo1234 seed distinction",
  );
  assert.doesNotMatch(runbook, SCRYPT_LITERAL, "runbook must not contain committed password hashes");
});

test("AC-50: planning documents are consistent and changed docs/tooling contain no committed secrets or hashes", () => {
  const spec = readText("SPEC.md");
  for (const id of ["AC-47", "AC-48", "AC-49", "AC-50"]) {
    assert.ok(spec.includes(id), `SPEC.md must contain ${id}`);
  }
  assert.match(readText("ROADMAP.md"), /Phase 11/, "ROADMAP.md must contain Phase 11");
  assert.match(readText("ANSWERS.md"), /Q-014/, "ANSWERS.md must contain Q-014");
  assert.match(readText("MAP.md"), /RYA-78|Phase 11/, "MAP.md must reference RYA-78/Phase 11");
  const tasks = readText("TASKS.md");
  assert.match(tasks, /Phase 11/, "TASKS.md must contain Phase 11 progress/plan");
  assert.match(tasks, /Phase 11 acceptance contract \(adopted at \/acceptance, 2026-12-27\)/, "TASKS.md must contain the Phase 11 acceptance contract heading");

  for (const relPath of [
    "README.md",
    "docs/CLOUDFLARE_DEPLOYMENT.md",
    "scripts/provision-staff.ts",
    "src/lib/provision-staff.ts",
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
