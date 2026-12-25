import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  assertScript,
  cleanupDir,
  git,
  isGitIgnored,
  makeTempDir,
  packageScripts,
  readPackageJson,
  readText,
  repoPath,
  runNpmScript,
  trackedFiles,
} from "./helpers.mjs";

// AC-34: local gate, real tests, documentation and self-contained git hygiene.

const SEED_EMAILS = [
  "maya@kestrel.test",
  "owen@kestrel.test",
  "tessa@kestrel.test",
  "liam@kestrel.test",
  "sora@kestrel.test",
  "nadia@kestrel.test",
  "rianna@kestrel.test",
  "vincent@kestrel.test",
  "elizabeth@kestrel.test",
];

test("AC-34: package.json defines the full local gate command set with real runner scripts", () => {
  const scripts = packageScripts();
  for (const name of ["dev", "build", "start", "lint", "typecheck", "test", "test:e2e", "gate", "db:reset"]) {
    assertScript(name);
  }
  assert.match(scripts.test, /\bnode\s+--test\b/, "npm test must run the Node test runner (node --test)");
  assert.match(scripts["test:e2e"], /\bplaywright\s+test\b/, "npm run test:e2e must run Playwright");
  assert.match(scripts.lint, /eslint/i, "npm run lint must run ESLint");
  assert.match(scripts.typecheck, /\btsc\b.*--noEmit|--noEmit.*\btsc\b/, "npm run typecheck must run tsc --noEmit");
  assert.match(scripts.build, /\bnext\s+build\b/, "npm run build must run next build");
  assert.match(scripts.start, /\bnext\s+start\b/, "npm run start must run next start");
  assert.match(scripts.dev, /\bnext\s+dev\b/, "npm run dev must run next dev");

  for (const name of ["lint", "typecheck", "test", "build", "test:e2e", "gate", "db:reset"]) {
    const cmd = scripts[name];
    assert.ok(
      !/^(true|:|echo\b|exit\s+0\b)/i.test(cmd.trim()),
      `npm script ${name} must not be a placeholder command: ${cmd}`,
    );
  }
  assert.doesNotMatch(scripts.test, /--test-name-pattern=(?!.*\S)|skip|no tests/i, "npm test must not skip all tests");

  const gateParts = scripts.gate
    .split("&&")
    .map((part) => part.trim().replace(/\s+/g, " "));
  const expected = ["npm run lint", "npm run typecheck", "npm test", "npm run build"];
  let cursor = -1;
  for (const step of expected) {
    const index = gateParts.findIndex((part, i) => i > cursor && part === step);
    assert.ok(
      index > cursor,
      `npm run gate must run "${step}" after previous gate steps in order (got: ${scripts.gate})`,
    );
    cursor = index;
  }
});

test("AC-34: AGENTS.md documents all required local commands", () => {
  const agents = readText("AGENTS.md");
  for (const command of [
    "npm run lint",
    "npm run typecheck",
    "npm test",
    "npm run build",
    "npm run gate",
    "npm run test:e2e",
    "npm run db:reset",
  ]) {
    assert.ok(agents.includes(command), `AGENTS.md must document \`${command}\``);
  }
});

test("AC-34 / AC-1: README documents run instructions, demo credentials, auth cookie and DATABASE_PATH", () => {
  const readme = readText("README.md");
  assert.match(readme, /Kestrel Pavilion/, "README must document the seeded business");
  for (const email of SEED_EMAILS) {
    assert.ok(readme.includes(email), `README must document seeded demo account ${email}`);
  }
  assert.ok(readme.includes("demo1234"), "README must document the demo password demo1234");
  assert.ok(readme.includes("harbourline_session"), "README must document the auth cookie name");
  assert.ok(readme.includes("DATABASE_PATH"), "README must document the DATABASE_PATH env override");
  for (const command of ["npm run db:reset", "npm run gate", "npm run test:e2e", "npm run dev"]) {
    assert.ok(readme.includes(command), `README must include the \`${command}\` command`);
  }
});

test("AC-34: .gitignore excludes dependencies, build output, env secrets, DB files, test output and pipeline data", () => {
  const samples = [
    "node_modules/pkg/index.js",
    ".next/server/app.js",
    ".env",
    ".env.local",
    "data/harbourline.db",
    "some/local.db",
    "tmp.sqlite",
    ".tmp/e2e/harbourline-e2e.db",
    ".pipeline/state.md",
    "deputy_extract_taste/mobile/source.jpg",
    "test-results/.last-run.json",
    "playwright-report/index.html",
  ];
  const missing = samples.filter((sample) => !isGitIgnored(sample));
  assert.deepEqual(
    missing,
    [],
    `these paths must be ignored by .gitignore but are not: ${missing.join(", ")}`,
  );
  assert.ok(
    isGitIgnored(".env.example") === false,
    ".env.example (non-secret example) should not be ignored",
  );
});

test("AC-34 / AC-33: no secrets, env files, generated DBs, pipeline files or reference images are tracked", () => {
  const files = trackedFiles();
  const forbidden = files.filter((file) => {
    if (file === ".env.example") return false;
    if (/^\.env($|\.)/.test(file)) return true;
    if (/\.(db|sqlite|sqlite3)(-wal|-shm|-journal)?$/i.test(file)) return true;
    if (/^(data|node_modules|\.next|\.next-[^/]+|out|\.pipeline|\.tmp|test-results|playwright-report|deputy_extract_taste)\//.test(file)) {
      return true;
    }
    if (/^deputy_extract_taste\//.test(file)) return true;
    return false;
  });
  assert.deepEqual(forbidden, [], `forbidden/generated files must not be committed: ${forbidden.join(", ")}`);

  // Scan application/config source (not docs/tests) for obvious committed credentials.
  const sourceFiles = files.filter(
    (file) =>
      /^(src|scripts|public)\//.test(file) ||
      /^(next\.config\.(?:ts|mjs|js)|middleware\.(?:ts|js)|proxy\.(?:ts|js)|eslint\.config\.(?:mjs|js|ts))$/.test(file),
  );
  const secretPatterns = [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /\bAKIA[0-9A-Z]{16}\b/,
    /\bghp_[A-Za-z0-9]{20,}\b/,
    /\bsk_live_[A-Za-z0-9]{10,}\b/,
    /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
  ];
  for (const file of sourceFiles) {
    const text = readFileSync(repoPath(file), "utf8");
    for (const pattern of secretPatterns) {
      assert.doesNotMatch(text, pattern, `${file} appears to contain a committed secret (${pattern})`);
    }
  }
});

test("AC-34: git diff --check is clean", () => {
  for (const args of [["diff", "--check"], ["diff", "--cached", "--check"]]) {
    const result = git(args);
    assert.equal(result.status, 0, `${args.join(" ")} must be clean:\n${result.stdout}\n${result.stderr}`);
  }
});

test("AC-34: runtime dependencies stay self-contained (no external service SDKs)", () => {
  const pkg = readPackageJson();
  const deps = Object.keys({ ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) });
  const forbidden = deps.filter((name) =>
    /(supabase|firebase|stripe|auth0|clerk|@aws-sdk|@google-cloud|openai|anthropic|twilio|sendgrid|mongodb|postgres|mysql|redis|@neondatabase|vercel\/blob)/i.test(
      name,
    ),
  );
  assert.deepEqual(forbidden, [], `external service dependencies are out of scope: ${forbidden.join(", ")}`);
});

test("AC-34: npm test runs real test files (acceptance suite present, no placeholder skips)", () => {
  const scripts = packageScripts();
  assert.match(scripts.test, /\bnode\s+--test\b/);
  const acceptanceDir = repoPath("tests", "acceptance");
  assert.ok(existsSync(acceptanceDir), "tests/acceptance directory must exist");
  const testFiles = readdirSync(acceptanceDir).filter((name) => name.endsWith(".test.mjs"));
  assert.ok(testFiles.length >= 2, `expected real Node test files under tests/acceptance, found ${testFiles.length}`);
  for (const file of testFiles) {
    const text = readFileSync(path.join(acceptanceDir, file), "utf8");
    assert.doesNotMatch(text, /\btest\.skip\s*\(|\bdescribe\.skip\s*\(/, `${file} must not skip tests`);
    assert.match(text, /\btest\s*\(/, `${file} must define real tests`);
  }
});

test("AC-34 / AC-1: npm run db:reset behaves against an isolated DATABASE_PATH", () => {
  assertScript("db:reset");
  const dir = makeTempDir();
  const dbPath = path.join(dir, "reset.db");
  try {
    const result = runNpmScript("db:reset", { env: { DATABASE_PATH: dbPath } });
    assert.equal(result.status, 0, `db:reset failed:\n${result.stdout}\n${result.stderr}`);
    assert.ok(existsSync(dbPath), "db:reset must create the database at DATABASE_PATH");
    assert.ok(readFileSync(dbPath).length > 0, "db:reset must write a non-empty SQLite database");
  } finally {
    cleanupDir(dir);
  }
});
