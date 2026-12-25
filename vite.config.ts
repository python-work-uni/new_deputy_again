import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig, type Plugin } from "vite";
import vinext from "vinext";

const workerDbPath = fileURLToPath(new URL("./src/lib/db-worker.ts", import.meta.url));
const workerStateDir = process.env.HARBOURLINE_WORKER_STATE_DIR?.trim();
const previewPortRaw = Number(process.env.WORKER_PREVIEW_PORT);
const previewPort =
  Number.isInteger(previewPortRaw) && previewPortRaw > 0 ? previewPortRaw : 3109;

const EMPTY_FS_SHIM_ID = "\0harbourline-worker-node-fs-shim";

function workerRuntimeShims(): Plugin {
  return {
    name: "harbourline-worker-runtime-shims",
    enforce: "pre",
    resolveId(source) {
      if (source === "node:fs" || source === "node:fs/promises") {
        return EMPTY_FS_SHIM_ID;
      }
      return null;
    },
    load(id) {
      if (id === EMPTY_FS_SHIM_ID) {
        return "export default {}; export const promises = {};";
      }
      return null;
    },
  };
}

function stripWorkerNodeFsImports(): Plugin {
  return {
    name: "harbourline-strip-worker-node-fs-imports",
    enforce: "post",
    renderChunk(code) {
      if (!code.includes("node:fs")) return null;
      const next = code
        .replace(/import\s*["']node:fs(?:\/promises)?["'];?/g, "")
        .replace(
          /import\s*\*\s*as\s+([A-Za-z0-9_$]+)\s+from\s*["']node:fs(?:\/promises)?["'];?/g,
          "const $1 = {};",
        );
      return next === code ? null : { code: next, map: null };
    },
  };
}

function copyBuildOutputToDist(): Plugin {
  return {
    name: "harbourline-copy-build-output",
    enforce: "post",
    closeBundle() {
      const sourceRoot = path.join(process.cwd(), ".cloudflare", "output", "v1");
      const workerRoot = path.join(sourceRoot, "workers", "default");
      const bundleDir = path.join(workerRoot, "bundle");
      if (!fs.existsSync(path.join(bundleDir, "index.js"))) return;
      const outDir = path.join(process.cwd(), "dist");
      fs.rmSync(outDir, { recursive: true, force: true });
      fs.mkdirSync(outDir, { recursive: true });
      const configPath = path.join(sourceRoot, "config.json");
      if (fs.existsSync(configPath)) {
        fs.copyFileSync(configPath, path.join(outDir, "config.json"));
      }
      const serverDir = path.join(outDir, "server");
      fs.cpSync(bundleDir, serverDir, { recursive: true });
      for (const file of ["worker.config.json", "vinext-externals.json"]) {
        const source = path.join(workerRoot, file);
        if (fs.existsSync(source)) {
          fs.copyFileSync(source, path.join(serverDir, file));
        }
      }
      const assetsDir = path.join(workerRoot, "assets");
      if (fs.existsSync(assetsDir)) {
        fs.cpSync(assetsDir, path.join(outDir, "client"), { recursive: true });
      }
      // vinext writes its own route types to .next/types/routes.d.ts, which is
      // incompatible with a stale Next.js validator.ts if both builds share
      // the workspace. Drop the generated types so the Next.js path regenerates
      // them on its next build and `tsc --noEmit` stays clean afterwards.
      fs.rmSync(path.join(process.cwd(), ".next", "types"), {
        recursive: true,
        force: true,
      });
    },
  };
}

export default defineConfig({
  plugins: [
    workerRuntimeShims(),
    vinext(),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
      ...(workerStateDir ? { persistState: { path: workerStateDir } } : {}),
    }),
    stripWorkerNodeFsImports(),
    copyBuildOutputToDist(),
  ],
  resolve: {
    alias: [
      {
        find: /^\.\/db$/,
        replacement: workerDbPath,
      },
      {
        find: /^@\/lib\/db$/,
        replacement: workerDbPath,
      },
    ],
  },
  preview: {
    host: "127.0.0.1",
    port: previewPort,
    strictPort: true,
  },
});
