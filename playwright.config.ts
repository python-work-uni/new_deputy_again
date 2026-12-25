import { defineConfig } from "@playwright/test";
import { BASE_URL, E2E_DB_PATH, E2E_PORT } from "./e2e/support/env";

// The isolated E2E database is reset by the webServer command (`npm run db:reset`)
// with DATABASE_PATH set to E2E_DB_PATH. Do not delete it at config load: Playwright
// may evaluate this config in worker processes while the server holds the database open.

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
