import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      {
        // See test/sqlite-shim.js — Node omits `sqlite` from builtinModules.
        find: /^node:sqlite$/,
        replacement: path.join(root, "test/sqlite-shim.js")
      }
    ]
  },
  test: {
    environment: "node",
    include: ["test/**/*.test.js"],
    setupFiles: ["test/setup.js"],
    env: {
      NODE_ENV: "test",
      LOG_LEVEL: "silent"
    },
    restoreMocks: true,
    pool: "forks"
  }
});
