import fs from "node:fs";
import path from "node:path";
import { preview } from "vite";

async function main(): Promise<void> {
  const distDir = path.resolve(process.cwd(), "dist");
  if (!fs.existsSync(path.join(distDir, "server"))) {
    throw new Error("Worker build output not found at dist/. Run npm run build:worker first.");
  }
  if (!process.env.HARBOURLINE_WORKER_STATE_DIR?.trim()) {
    process.env.HARBOURLINE_WORKER_STATE_DIR = ".tmp/worker-state";
  }
  const portRaw = Number(process.env.WORKER_PREVIEW_PORT);
  const port = Number.isInteger(portRaw) && portRaw > 0 ? portRaw : 3109;
  process.env.WORKER_PREVIEW_PORT = String(port);

  const server = await preview({
    root: process.cwd(),
    preview: {
      host: "127.0.0.1",
      port,
      strictPort: true,
    },
  });
  console.log(`harbourline Worker preview listening on http://127.0.0.1:${port}`);

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    try {
      await server.close();
    } catch {
      // Server may already be closed.
    }
    process.exit(0);
  };
  process.on("SIGTERM", () => {
    void shutdown();
  });
  process.on("SIGINT", () => {
    void shutdown();
  });
}

main().catch((error: unknown) => {
  console.error(
    `Worker preview failed: ${error instanceof Error ? error.message : "unexpected error"}`,
  );
  process.exitCode = 1;
});
