import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  // The API lives in its own repo (new-fintech_backend). By default we proxy to
  // the local backend; set VITE_API_PROXY_TARGET in .env to point elsewhere.
  const env = loadEnv(mode, process.cwd(), "");
  const apiTarget = env.VITE_API_PROXY_TARGET || "http://localhost:4000";

  const apiProxy = {
    "/api": {
      target: apiTarget,
      changeOrigin: false
    }
  };

  return {
    root: "client",
    base: "./",
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: false,
      proxy: apiProxy
    },
    preview: {
      port: 5000,
      proxy: apiProxy
    },
    build: {
      outDir: "../dist",
      emptyOutDir: true,
      sourcemap: false,
      target: "es2020"
    }
  };
});
