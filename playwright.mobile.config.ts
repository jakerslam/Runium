import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:5491";
export default defineConfig({
  testDir: "./e2e",
  testMatch: "mobile-polish.spec.ts",
  timeout: 90_000,
  workers: 2,
  use: { baseURL, actionTimeout: 12_000 },
  projects: [
    { name: "iPhone Safari", use: { ...devices["iPhone 13"], defaultBrowserType: "webkit" } },
    { name: "Android Chrome", use: { ...devices["Pixel 7"], defaultBrowserType: "chromium" } },
  ],
  webServer: {
    command: "npm run dev -- --port 5491 --strictPort",
    url: baseURL,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
