import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import * as yamlLib from "js-yaml";
import {
  git,
  isGitIgnored,
  readText,
  repoPath,
  repoRoot,
  trackedFiles,
} from "./helpers.mjs";
import {
  assertNoLiteralSecrets,
  assertRepoFile,
  readRepoText,
} from "./phase7-helpers.mjs";

const yaml = yamlLib.default ?? yamlLib;

// AC-39: GitHub Actions workflow validity/gating/secret-driven deploy to the
// digipark Worker, post-deploy smoke check failing on non-200, deployment/
// rollback/bootstrap runbook, and no committed credentials/local Worker state.

const WORKFLOW_PATH = ".github/workflows/deploy.yml";
const RUNBOOK_PATH = "docs/CLOUDFLARE_DEPLOYMENT.md";

function loadWorkflow() {
  assertRepoFile(WORKFLOW_PATH, `Phase 7 requires the deploy workflow at ${WORKFLOW_PATH}`);
  const text = readText(WORKFLOW_PATH);
  let doc;
  try {
    doc = yaml.load(text);
  } catch (error) {
    assert.fail(`${WORKFLOW_PATH} must parse as valid YAML: ${error}`);
  }
  assert.ok(doc && typeof doc === "object", `${WORKFLOW_PATH} must parse to a YAML mapping`);
  return { text, doc };
}

function triggersOf(doc) {
  return doc.on ?? doc.true;
}

function stepsOf(job) {
  return Array.isArray(job?.steps) ? job.steps : [];
}

function runText(steps) {
  return steps.map((step) => (typeof step?.run === "string" ? step.run : "")).join("\n");
}

function findRunStep(steps, pattern) {
  return steps.findIndex((step) => typeof step?.run === "string" && pattern.test(step.run));
}

function envFor(job, step) {
  return { ...(job?.env ?? {}), ...(step?.env ?? {}) };
}

function hasEnvSecret(envMap, secretExpr) {
  return Object.values(envMap).some(
    (value) => typeof value === "string" && value.replace(/\s+/g, "").includes(secretExpr.replace(/\s+/g, "")),
  );
}

function assertNoContinueOnError(node, trail = "workflow") {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    node.forEach((item, index) => assertNoContinueOnError(item, `${trail}[${index}]`));
    return;
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === "continue-on-error" && value === true) {
      assert.fail(`${trail} must not set continue-on-error: true (fail closed)`);
    }
    if (key === "continue-on-error" && typeof value === "string" && /true/i.test(value)) {
      assert.fail(`${trail} must not set continue-on-error: true (fail closed)`);
    }
    assertNoContinueOnError(value, `${trail}.${key}`);
  }
}

function runNpmAsync(args, { env = {}, timeout = 60_000 } = {}) {
  return new Promise((resolve) => {
    const child = spawn("npm", args, {
      cwd: repoRoot,
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    child.stdout?.on("data", (chunk) => {
      stdout += String(chunk);
    });
    child.stderr?.on("data", (chunk) => {
      stderr += String(chunk);
    });
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeout);
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      resolve({ status: code, signal, stdout, stderr, timedOut });
    });
  });
}

test("AC-39: deploy.yml is valid YAML, triggers on push to main + workflow_dispatch, cancels in progress and fails closed", () => {
  const { text, doc } = loadWorkflow();
  assertNoLiteralSecrets(text, WORKFLOW_PATH);
  assertNoContinueOnError(doc, WORKFLOW_PATH);

  const triggers = triggersOf(doc);
  assert.ok(triggers && typeof triggers === "object", "workflow must define on: triggers");
  assert.ok(triggers.push && typeof triggers.push === "object", "workflow must trigger on push");
  const branches = triggers.push.branches;
  assert.ok(Array.isArray(branches), "push trigger must pin branches");
  assert.deepEqual(branches, ["main"], "push trigger must target main only");
  assert.ok(
    Object.prototype.hasOwnProperty.call(triggers, "workflow_dispatch"),
    "workflow must support manual workflow_dispatch",
  );
  assert.equal(triggers.pull_request, undefined, "workflow must not trigger on pull_request");

  assert.equal(doc.permissions?.contents, "read", "workflow should declare minimal contents: read permission");
  assert.ok(doc.concurrency && typeof doc.concurrency === "object", "workflow must define concurrency");
  assert.equal(
    doc.concurrency["cancel-in-progress"],
    true,
    "workflow concurrency must cancel in-progress deploys",
  );
  assert.match(
    String(doc.concurrency.group ?? ""),
    /github\.(?:ref|workflow)/,
    "concurrency group must be scoped to the workflow/ref",
  );

  assert.ok(doc.jobs && typeof doc.jobs === "object", "workflow must define jobs");
  assert.ok(doc.jobs.gate, "workflow must define a gate job");
  assert.ok(doc.jobs.deploy, "workflow must define a deploy job");
  const needs = Array.isArray(doc.jobs.deploy.needs)
    ? doc.jobs.deploy.needs
    : [doc.jobs.deploy.needs];
  assert.ok(needs.includes("gate"), "deploy job must depend on the gate job (fail closed)");

  for (const [jobId, job] of Object.entries(doc.jobs)) {
    const contents = runText(stepsOf(job));
    assert.doesNotMatch(
      contents,
      /\|\|\s*(?:true|exit\s+0)\b/i,
      `job ${jobId} must not swallow failures with || true / || exit 0`,
    );
  }
});

test("AC-39: deploy workflow gates on npm ci + npm run gate, migrates D1, builds/deploys digipark, checks secrets and post-deploy smoke URL", () => {
  const { text, doc } = loadWorkflow();
  const gateJob = doc.jobs.gate;
  const deployJob = doc.jobs.deploy;
  const gateSteps = stepsOf(gateJob);
  const deploySteps = stepsOf(deployJob);

  for (const [jobId, job] of [
    ["gate", gateJob],
    ["deploy", deployJob],
  ]) {
    const steps = stepsOf(job);
    const checkout = steps.findIndex(
      (step) => typeof step?.uses === "string" && /^actions\/checkout@/.test(step.uses),
    );
    assert.ok(checkout >= 0, `${jobId} job must check out the repository`);
    const setupIndex = steps.findIndex(
      (step) => typeof step?.uses === "string" && /^actions\/setup-node@/.test(step.uses),
    );
    assert.ok(setupIndex >= 0, `${jobId} job must use actions/setup-node`);
    const nodeVersion = String(steps[setupIndex]?.with?.["node-version"] ?? "");
    assert.match(nodeVersion, /(?:^|\D)24(?:\D|$)/, `${jobId} job must use Node 24 (got: ${nodeVersion})`);
  }

  const gateText = runText(gateSteps);
  const gateCi = gateSteps.findIndex((step) => typeof step?.run === "string" && /\bnpm\s+ci\b/.test(step.run));
  const gateRun = findRunStep(gateSteps, /\bnpm\s+run\s+gate\b/);
  assert.ok(gateCi >= 0, "gate job must run npm ci");
  assert.ok(gateRun >= 0, "gate job must run npm run gate");
  assert.ok(gateCi < gateRun, "gate job must run npm ci before npm run gate");
  assert.match(gateText, /\bnpm\s+ci\b/);
  assert.match(gateText, /\bnpm\s+run\s+gate\b/);

  const deployText = runText(deploySteps);
  const ciIndex = deploySteps.findIndex((step) => typeof step?.run === "string" && /\bnpm\s+ci\b/.test(step.run));
  const migrateIndex = findRunStep(deploySteps, /\bnpm\s+run\s+db:migrate:remote\b/);
  const buildIndex = findRunStep(deploySteps, /\bnpm\s+run\s+build:worker\b/);
  const deployIndex = findRunStep(deploySteps, /@vinext\/cloudflare\s+deploy/);
  const smokeIndex = findRunStep(deploySteps, /\bnpm\s+run\s+smoke:live\b/);
  for (const [label, index] of [
    ["npm ci", ciIndex],
    ["npm run db:migrate:remote", migrateIndex],
    ["npm run build:worker", buildIndex],
    ["npx @vinext/cloudflare deploy --skip-build", deployIndex],
    ["npm run smoke:live", smokeIndex],
  ]) {
    assert.ok(index >= 0, `deploy job must include step: ${label}`);
  }
  assert.ok(
    ciIndex < migrateIndex &&
      migrateIndex < buildIndex &&
      buildIndex < deployIndex &&
      deployIndex < smokeIndex,
    "deploy job steps must run in order: npm ci -> D1 migrate -> build Worker -> deploy -> smoke",
  );
  assert.match(
    deployText,
    /\bnpx\s+@vinext\/cloudflare\s+deploy\s+--skip-build\b/,
    "deploy job must deploy with npx @vinext/cloudflare deploy --skip-build",
  );
  assert.ok(text.includes("digipark"), "workflow must reference the digipark Worker");

  for (const [label, index] of [
    ["migrate", migrateIndex],
    ["deploy", deployIndex],
  ]) {
    const envMap = envFor(deployJob, deploySteps[index]);
    assert.ok(
      hasEnvSecret(envMap, "${{ secrets.CLOUDFLARE_API_TOKEN }}"),
      `${label} step must receive secrets.CLOUDFLARE_API_TOKEN`,
    );
    assert.ok(
      hasEnvSecret(envMap, "${{ secrets.CLOUDFLARE_ACCOUNT_ID }}"),
      `${label} step must receive secrets.CLOUDFLARE_ACCOUNT_ID`,
    );
  }
  assert.match(text, /\$\{\{\s*secrets\.CLOUDFLARE_API_TOKEN\s*\}\}/);
  assert.match(text, /\$\{\{\s*secrets\.CLOUDFLARE_ACCOUNT_ID\s*\}\}/);

  const smokeStep = deploySteps[smokeIndex];
  const smokeEnv = envFor(deployJob, smokeStep);
  const workerUrl = Object.values(smokeEnv).find((value) => typeof value === "string" && value.includes("workers.dev"));
  assert.ok(workerUrl, "post-deploy smoke step must receive a WORKER_URL env");
  assert.match(
    String(workerUrl),
    /https:\/\/digipark\.\$\{\{\s*vars\.CLOUDFLARE_WORKERS_SUBDOMAIN\s*\}\}\.workers\.dev/,
    "smoke URL must be https://digipark.${{ vars.CLOUDFLARE_WORKERS_SUBDOMAIN }}.workers.dev",
  );
  assert.ok(
    smokeStep.if === undefined || !/always\(|failure\(\)/i.test(String(smokeStep.if)),
    "post-deploy smoke must not be skipped on failure/always()",
  );
  assertNoLiteralSecrets(text, WORKFLOW_PATH);
});

test("AC-39: deployment/rollback/bootstrap/secret-setup runbook exists with required steps and URL template", () => {
  assertRepoFile(
    RUNBOOK_PATH,
    "Phase 7 requires the deployment/rollback/bootstrap runbook at docs/CLOUDFLARE_DEPLOYMENT.md",
  );
  const runbook = readText(RUNBOOK_PATH);
  assertNoLiteralSecrets(runbook, RUNBOOK_PATH);
  assert.ok(runbook.includes("digipark"), "runbook must name the digipark Worker");
  assert.ok(
    runbook.includes("https://digipark.<workers-subdomain>.workers.dev"),
    "runbook must pin the URL template https://digipark.<workers-subdomain>.workers.dev",
  );
  for (const token of [
    ".github/workflows/deploy.yml",
    "CLOUDFLARE_API_TOKEN",
    "CLOUDFLARE_ACCOUNT_ID",
    "CLOUDFLARE_WORKERS_SUBDOMAIN",
    "Workers Scripts:Edit",
    "D1:Edit",
    "Account Settings:Read",
    "npm run gate",
    "npm run build:worker",
    "npm run db:migrate:local",
    "npm run db:migrate:remote",
    "npm run bootstrap:manager -- --local",
    "npm run bootstrap:manager -- --remote",
    "npm run smoke:live",
    "workflow_dispatch",
    "demo1234",
  ]) {
    assert.ok(runbook.includes(token), `runbook must document ${token}`);
  }
  assert.match(runbook, /push[^\n]*\bmain\b|\bmain\b[^\n]*push/i, "runbook must document push-to-main deployment");
  assert.match(
    runbook,
    /verifier\s+PASS|verified\s+PASS/i,
    "runbook must explain auto-deploy-after-verifier-PASS policy mapping",
  );
  assert.match(runbook, /rollback/i, "runbook must include rollback steps");
  assert.match(
    runbook,
    /git revert|previous (?:commit|deployment|version)|redeploy/i,
    "runbook must explain rolling back to a previous deployment or commit",
  );
  assert.match(runbook, /forward[- ]only/i, "runbook must document forward-only D1 migrations");
  assert.match(runbook, /Workers Free/i, "runbook must document Workers Free plan constraints");
  assert.match(runbook, /500\s*MB|7[- ]day/i, "runbook must document Workers Free D1 limits/recovery window");
  assert.match(runbook, /d1\s+create/i, "runbook must document initial D1 database creation");
  assert.match(runbook, /rotat/i, "runbook must document secret/bootstrap rotation");
  assert.match(runbook, /lockout|lock out|emergency/i, "runbook must document emergency lockout handling");
  assert.match(
    runbook,
    /production[^\n]*(?:never|no|not|forbidden|must not)[^\n]*(?:demo seed|demo1234|demo accounts?)/i,
    "runbook must state production never uses demo seed/demo accounts",
  );

  const readme = readText("README.md");
  assert.ok(
    readme.includes("CLOUDFLARE_DEPLOYMENT.md"),
    "README must link the Cloudflare deployment runbook",
  );
  assert.ok(readme.includes("npm run build:worker"), "README must document npm run build:worker");
  assert.ok(readme.includes("BOOTSTRAP_MANAGER_EMAIL"), "README must document production bootstrap env");
});

test("AC-39: smoke:live fails closed on non-200 health/login and wrong health JSON, passing only on a healthy target", async () => {
  assertRepoFile("scripts/smoke-live.ts", "Phase 7 requires scripts/smoke-live.ts");
  const pkg = JSON.parse(readText("package.json"));
  assert.equal(
    pkg.scripts?.["smoke:live"],
    "tsx scripts/smoke-live.ts",
    'package.json must pin "smoke:live": "tsx scripts/smoke-live.ts"',
  );

  const state = {
    healthStatus: 200,
    healthBody: JSON.stringify({ status: "ok", database: "ok" }),
    healthContentType: "application/json",
    loginStatus: 200,
    loginBody: "<!doctype html><html><body>harbourline Sign in</body></html>",
    loginContentType: "text/html",
    requests: [],
  };
  const server = createServer((req, res) => {
    state.requests.push(`${req.method} ${req.url}`);
    if (req.url === "/api/health") {
      res.writeHead(state.healthStatus, { "content-type": state.healthContentType });
      res.end(state.healthBody);
      return;
    }
    if (req.url === "/login") {
      const headers = { "content-type": state.loginContentType };
      if (state.loginStatus >= 300 && state.loginStatus < 400) headers.location = "/home";
      res.writeHead(state.loginStatus, headers);
      res.end(state.loginBody);
      return;
    }
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("not found");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const env = {
    WORKER_URL: baseUrl,
    CLOUDFLARE_API_TOKEN: "smoke-secret-token-must-not-print",
    CLOUDFLARE_ACCOUNT_ID: "smoke-account-must-not-print",
  };

  try {
    const ok = await runNpmAsync(["run", "smoke:live"], { env, timeout: 90_000 });
    assert.equal(
      ok.status,
      0,
      `smoke:live must exit 0 for healthy 200 /api/health + /login\nstdout:\n${ok.stdout}\nstderr:\n${ok.stderr}`,
    );
    assert.ok(
      !ok.stdout.includes(env.CLOUDFLARE_API_TOKEN) && !ok.stderr.includes(env.CLOUDFLARE_API_TOKEN),
      "smoke:live must not print credentials",
    );
    assert.ok(state.requests.includes("GET /api/health"), "smoke:live must request GET /api/health");
    assert.ok(state.requests.includes("GET /login"), "smoke:live must request GET /login");

    state.healthStatus = 503;
    state.healthBody = JSON.stringify({ status: "error", database: "unavailable" });
    const badHealth = await runNpmAsync(["run", "smoke:live"], { env, timeout: 90_000 });
    assert.notEqual(badHealth.status, 0, "smoke:live must fail when /api/health returns 503");

    state.healthStatus = 200;
    state.healthBody = JSON.stringify({ status: "ok", database: "down" });
    const wrongHealth = await runNpmAsync(["run", "smoke:live"], { env, timeout: 90_000 });
    assert.notEqual(wrongHealth.status, 0, "smoke:live must fail when /api/health JSON is not exact ok/ok");

    state.healthBody = JSON.stringify({ status: "ok", database: "ok" });
    state.loginStatus = 404;
    state.loginBody = "not found";
    const badLogin = await runNpmAsync(["run", "smoke:live"], { env, timeout: 90_000 });
    assert.notEqual(badLogin.status, 0, "smoke:live must fail when /login returns 404");

    state.loginStatus = 302;
    state.loginBody = "";
    const redirectLogin = await runNpmAsync(["run", "smoke:live"], { env, timeout: 90_000 });
    assert.notEqual(
      redirectLogin.status,
      0,
      "smoke:live must fail on redirect/non-200 for /login (no redirect following)",
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("AC-39: .dev.vars/env/credentials/Cloudflare generation/local Worker state are ignored and never tracked", () => {
  const ignoredSamples = [
    ".dev.vars",
    ".dev.vars.local",
    ".env",
    ".env.production",
    ".cloudflare/types/worker.d.ts",
    ".cloudflare/state/v3/d1/x.sqlite",
    ".wrangler/state/v3/d1/x.sqlite",
    "dist/server/index.js",
    ".tmp/worker-state/v3/d1/x.sqlite",
  ];
  const notIgnored = ignoredSamples.filter((sample) => !isGitIgnored(sample));
  assert.deepEqual(notIgnored, [], `these Worker/env paths must be gitignored: ${notIgnored.join(", ")}`);

  const files = trackedFiles();
  const forbidden = files.filter((file) => {
    if (file === ".env.example") return false;
    if (/^\.env($|\.)/.test(file)) return true;
    if (/\.dev\.vars($|\.)/.test(file)) return true;
    if (/^\.cloudflare\//.test(file) || /^\.wrangler\//.test(file) || /^dist\//.test(file)) return true;
    if (/^\.(?:tmp|pipeline)\//.test(file)) return true;
    if (/\.(db|sqlite|sqlite3)(-wal|-shm|-journal)?$/i.test(file)) return true;
    return false;
  });
  assert.deepEqual(forbidden, [], `forbidden Worker state/secret files must not be tracked: ${forbidden.join(", ")}`);

  const scanCandidates = [
    "package.json",
    "vite.config.ts",
    "cloudflare.config.ts",
    WORKFLOW_PATH,
    "src/lib/sql.ts",
    "src/lib/db-worker.ts",
    "src/lib/bootstrap.ts",
    "scripts/bootstrap-manager.ts",
    "scripts/d1-migrate.ts",
    "scripts/preview-worker.ts",
    "scripts/smoke-live.ts",
  ];
  for (const relPath of scanCandidates) {
    if (!existsSync(repoPath(relPath))) continue;
    const text = readFileSync(repoPath(relPath), "utf8");
    assertNoLiteralSecrets(text, relPath);
  }

  // The git diff/check hygiene plus tracked files must not include a literal
  // Cloudflare account/database id in cloudflare.config.ts.
  if (existsSync(repoPath("cloudflare.config.ts"))) {
    const cf = readRepoText("cloudflare.config.ts");
    assert.doesNotMatch(
      cf,
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
      "cloudflare.config.ts must not commit a Cloudflare account/database UUID",
    );
  }

  const check = git(["diff", "--check"]);
  assert.equal(check.status, 0, `git diff --check must stay clean:\n${check.stdout}\n${check.stderr}`);
});
