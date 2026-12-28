import path from "node:path";

// Playwright is always invoked from the repository root via `npm run test:e2e`.
export const REPO_ROOT = process.cwd();
export const E2E_PORT = Number(process.env.E2E_PORT ?? 3107);
export const BASE_URL = `http://localhost:${E2E_PORT}`;
export const E2E_DB_PATH = path.join(REPO_ROOT, ".tmp", "e2e", "harbourline-e2e.db");

export const SEED_PASSWORD = "demo1234";
export const STAFF_DEFAULT_PASSWORD = "Demo1234";
export const SEED_MANAGER_EMAIL = "maya@kestrel.test";

export const SEED_EMPLOYEES = [
  { email: "owen@kestrel.test", firstName: "Owen", lastName: "Patel", employmentType: "full-time", area: "Manager/Supervisor", hourlyRateCents: 3250, annualLeaveDays: 20, sickLeaveDays: 10 },
  { email: "tessa@kestrel.test", firstName: "Tessa", lastName: "Brooks", employmentType: "part-time", area: "Guest Experience", hourlyRateCents: 3000, annualLeaveDays: 20, sickLeaveDays: 10 },
  { email: "liam@kestrel.test", firstName: "Liam", lastName: "Novak", employmentType: "casual", area: "Guest Experience", hourlyRateCents: 2950, annualLeaveDays: 0, sickLeaveDays: 0 },
  { email: "sora@kestrel.test", firstName: "Sora", lastName: "Chen", employmentType: "casual", area: "Guest Experience", hourlyRateCents: 2900, annualLeaveDays: 0, sickLeaveDays: 0 },
  { email: "nadia@kestrel.test", firstName: "Nadia", lastName: "Reyes", employmentType: "part-time", area: "Reception and 7D Cinema", hourlyRateCents: 2850, annualLeaveDays: 20, sickLeaveDays: 10 },
  { email: "rianna@kestrel.test", firstName: "Rianna", lastName: "Pereira", employmentType: "casual", area: "Retail", hourlyRateCents: 2700, annualLeaveDays: 0, sickLeaveDays: 0 },
  { email: "vincent@kestrel.test", firstName: "Vincent", lastName: "Chen", employmentType: "full-time", area: "Retail", hourlyRateCents: 2800, annualLeaveDays: 20, sickLeaveDays: 10 },
  { email: "elizabeth@kestrel.test", firstName: "Elizabeth", lastName: "Petrova", employmentType: "full-time", area: "Manager/Supervisor", hourlyRateCents: 3300, annualLeaveDays: 20, sickLeaveDays: 10 },
] as const;

export const ALL_SEED_EMAILS = [SEED_MANAGER_EMAIL, ...SEED_EMPLOYEES.map((e) => e.email)];

export const SEED_LOCATIONS = ["Kestrel Pavilion", "North Quay"] as const;
export const SEED_AREAS = [
  { name: "Manager/Supervisor", colour: "#40406d" },
  { name: "Retail", colour: "#ba4993" },
  { name: "Birthday Party", colour: "#d97706" },
  { name: "Reception and 7D Cinema", colour: "#108f6e" },
  { name: "Guest Experience", colour: "#1f77bc" },
  { name: "7D", colour: "#7c3aed" },
] as const;
