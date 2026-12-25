import { env } from "cloudflare:workers";
import { createD1SqlDatabase, type D1DatabaseLike, type SqlDatabase } from "./sql";

// Worker production entry point. This module must never import the local Node
// DB entry, Node-only storage modules, or the demo seed module. D1 schema
// setup is performed by scripts/d1-migrate.ts before preview/deploy.

export async function getDb(): Promise<SqlDatabase> {
  const binding = (env as unknown as { DB?: D1DatabaseLike }).DB;
  if (!binding) {
    throw new Error("Cloudflare D1 binding DB is not configured");
  }
  return createD1SqlDatabase(binding);
}
