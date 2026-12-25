import { resetDatabase } from "../src/lib/db";

try {
  const dbPath = await resetDatabase();
  console.log(`Seeded harbourline database at ${dbPath}`);
} catch (error) {
  console.error("Failed to reset harbourline database:", error);
  process.exit(1);
}
