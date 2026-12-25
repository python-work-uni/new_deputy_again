import path from "node:path";
import { Miniflare } from "miniflare";
import { createD1SqlDatabase, type D1DatabaseLike, type SqlDatabase } from "../src/lib/sql";

export const WORKER_NAME = "digipark";
export const D1_DATABASE_NAME = "harbourline";
export const DEFAULT_WORKER_STATE_DIR = ".tmp/worker-state";

export function getWorkerStateDir(): string {
  const configured = process.env.HARBOURLINE_WORKER_STATE_DIR?.trim();
  return path.resolve(process.cwd(), configured && configured.length > 0 ? configured : DEFAULT_WORKER_STATE_DIR);
}

const STUB_WORKER_SCRIPT = `export default { fetch() { return new Response("ok"); } };`;

function createLocalMiniflare(stateDir: string): Miniflare {
  return new Miniflare({
    resourcePersistencePath: path.join(stateDir, "v3"),
    enableDevRegistry: false,
    logRequests: false,
    workers: [
      {
        config: {
          name: WORKER_NAME,
          compatibilityDate: "2026-12-01",
          compatibilityFlags: ["nodejs_compat"],
          env: {
            DB: { type: "d1", name: D1_DATABASE_NAME },
          },
          manifest: {
            mainModule: "index.js",
            modulesRoot: "/",
            modules: {
              "index.js": {
                type: "esm",
                contents: STUB_WORKER_SCRIPT,
              },
            },
          },
        },
      },
    ],
  });
}

/**
 * Open the local D1 binding used by the Worker preview and run a callback
 * against it through the shared async SQL adapter. The local state directory
 * is shared with `preview:worker` via HARBOURLINE_WORKER_STATE_DIR.
 */
export async function withLocalD1Database<T>(
  callback: (db: SqlDatabase) => Promise<T>,
  stateDir: string = getWorkerStateDir(),
): Promise<T> {
  const miniflare = createLocalMiniflare(stateDir);
  try {
    const binding = await miniflare.getD1Database("DB", WORKER_NAME);
    const db = createD1SqlDatabase(binding as unknown as D1DatabaseLike);
    return await callback(db);
  } finally {
    await miniflare.dispose();
  }
}
