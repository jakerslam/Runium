import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  base: process.env.RUNIUM_BASE_PATH || "/",
  test: { include: ["src/**/*.test.{ts,tsx}"] },
  worker: { format: "es" },
});
