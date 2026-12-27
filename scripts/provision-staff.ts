import { provisionStaffAccounts } from "../src/lib/provision-staff";
import { withLocalD1Database } from "./local-d1";
import { withRemoteD1Database } from "./d1-remote";

function parseTarget(): "local" | "remote" {
  const args = process.argv.slice(2);
  const local = args.includes("--local");
  const remote = args.includes("--remote");
  const unknown = args.filter((arg) => arg !== "--local" && arg !== "--remote");
  if (unknown.length > 0 || local === remote) {
    throw new Error(
      "Usage: npm run provision:staff -- --local|--remote (exactly one target is required)",
    );
  }
  return local ? "local" : "remote";
}

async function main(): Promise<void> {
  const target = parseTarget();
  if (target === "remote") {
    const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
    if (!token || !accountId) {
      throw new Error(
        "Remote provisioning requires CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID environment variables",
      );
    }
  }

  const result =
    target === "local"
      ? await withLocalD1Database((db) => provisionStaffAccounts(db))
      : await withRemoteD1Database((db) => provisionStaffAccounts(db));

  console.log(
    `Provisioned ${result.total} staff accounts: ${result.managers} manager(s), ${result.employees} employee(s), ${result.created} created, ${result.reused} reused.`,
  );
  for (const account of result.accounts) {
    console.log(`- ${account.email} (user id ${account.userId}, ${account.role})`);
  }
}

main().catch((error: unknown) => {
  console.error(
    `Provisioning failed: ${error instanceof Error ? error.message : "unexpected error"}`,
  );
  process.exitCode = 1;
});
