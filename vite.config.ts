import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { assert: "assert/" } },
  base: process.env.RUNIUM_BASE_PATH || "/",
  optimizeDeps: { esbuildOptions: { target: "es2022" } },
  build: { target: "es2022" },
  test: { include: ["src/**/*.test.{ts,tsx}"] },
  worker: { format: "es" },
});
