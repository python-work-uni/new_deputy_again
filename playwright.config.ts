import { defineConfig } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { BASE_URL, E2E_DB_PATH, E2E_PORT } from "./e2e/support/env";

// Remove any previous isolated database before the webServer starts it.
fs.mkdirSync(path.dirname(E2E_DB_PATH), { recursive: true });
for (const suffix of ["", "-wal", "-shm", "-journal"]) {
  fs.rmSync(`${E2E_DB_PATH}${suffix}`, { force: true });
}

export default defineConfig({
  testDir: "./e2e",
  testMatch: /.*\.spec\.ts/,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  outputDir: "test-results",
  use: {
    baseURL: BASE_URL,
    viewport: { width: 1280, height: 800 },
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `npm run db:reset && npm run build && npm run start -- -p ${E2E_PORT}`,
    url: `${BASE_URL}/login`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: {
      ...process.env,
      DATABASE_PATH: E2E_DB_PATH,
      NODE_ENV: "production",
    },
  },
  projects: [
    {
      name: "chromium",
      use: { browserName: "chromium" },
    },
  ],
});
