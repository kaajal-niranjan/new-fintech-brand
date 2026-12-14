import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const apiProxy = {
  "/api": {
    target: "http://localhost:4000",
    changeOrigin: false
  }
};

export default defineConfig({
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
});
