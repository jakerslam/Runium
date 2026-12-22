import { defineConfig } from "@playwright/test";

const previewBuild = process.env.RUNIUM_PREVIEW === "1";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:5189";
const serverPort = new URL(baseURL).port || "5189";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  workers: process.env.CI ? 1 : 2,
  use: { baseURL, browserName: "chromium" },
  webServer: {
    command: previewBuild
      ? `pnpm preview --host 0.0.0.0 --port ${serverPort} --strictPort`
      : `npm run dev -- --port ${serverPort} --strictPort`,
    env: { VITE_LOCAL_COMPLETION_EXPERIMENT: "true" },
    url: baseURL,
    reuseExistingServer: Boolean(process.env.PLAYWRIGHT_BASE_URL),
    timeout: 60_000,
  },
});
