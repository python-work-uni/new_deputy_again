import { bootstrapProductionManager } from "../src/lib/bootstrap";
import { withLocalD1Database } from "./local-d1";
import { withRemoteD1Database } from "./d1-remote";

function parseTarget(): "local" | "remote" {
  const args = process.argv.slice(2);
  const local = args.includes("--local");
  const remote = args.includes("--remote");
  const unknown = args.filter((arg) => arg !== "--local" && arg !== "--remote");
  if (unknown.length > 0 || local === remote) {
    throw new Error("Usage: npm run bootstrap:manager -- --local|--remote");
  }
  return local ? "local" : "remote";
}

async function main(): Promise<void> {
  const target = parseTarget();
  const env = {
    BOOTSTRAP_MANAGER_EMAIL: process.env.BOOTSTRAP_MANAGER_EMAIL,
    BOOTSTRAP_MANAGER_PASSWORD: process.env.BOOTSTRAP_MANAGER_PASSWORD,
    BOOTSTRAP_MANAGER_PASSWORD_HASH: process.env.BOOTSTRAP_MANAGER_PASSWORD_HASH,
    BOOTSTRAP_MANAGER_FIRST_NAME: process.env.BOOTSTRAP_MANAGER_FIRST_NAME,
    BOOTSTRAP_MANAGER_LAST_NAME: process.env.BOOTSTRAP_MANAGER_LAST_NAME,
    BOOTSTRAP_MANAGER_PREFERRED_NAME: process.env.BOOTSTRAP_MANAGER_PREFERRED_NAME,
    BOOTSTRAP_MANAGER_PHONE: process.env.BOOTSTRAP_MANAGER_PHONE,
  };
  const result =
    target === "local"
      ? await withLocalD1Database((db) => bootstrapProductionManager(db, env))
      : await withRemoteD1Database((db) => bootstrapProductionManager(db, env));
  console.log(`Production manager ready: ${result.email} (user id ${result.userId})`);
}

main().catch((error: unknown) => {
  console.error(
    `Bootstrap failed: ${error instanceof Error ? error.message : "unexpected error"}`,
  );
  process.exitCode = 1;
});
