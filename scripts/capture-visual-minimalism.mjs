import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.VISUAL_PHASE || "before";
const root = `docs/quality/evidence/visual-minimalism-polish/${phase}`;
const base = process.env.RUNIUM_VISUAL_URL || "http://127.0.0.1:54993";
const browser = await chromium.launch();
try {
  for (const theme of ["light", "dark"]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: theme, reducedMotion: "reduce" });
    const page = await context.newPage();
    const dir = `${root}/${theme}`;
    await mkdir(dir, { recursive: true });
    const shot = async name => { await page.waitForTimeout(250); await page.screenshot({ path: `${dir}/${name}.png` }); };
    await page.goto(base);
    await page.getByRole("heading", { name: /One workspace/ }).waitFor();
    await shot("home-empty");
    await page.getByRole("button", { name: "Create project", exact: true }).click();
    await shot("create-dialog");
    await page.getByLabel("Project name").fill("Visual workspace");
    await page.getByLabel("Starting template").selectOption("counter");
    await page.getByRole("dialog").getByRole("button", { name: "Create project" }).click();
    await page.waitForURL("**/#/studio/**");
    const studio = page.url();
    await page.goto(base);
    const nav = page.getByRole("navigation", { name: "Home navigation" });
    await nav.getByRole("button", { name: "Library" }).click();
    await shot("library");
    await page.getByRole("button", { name: "Favorites", exact: true }).click();
    await shot("home-secondary");
    await nav.getByRole("button", { name: "Settings" }).click();
    await shot("settings");
    await page.goto(studio);
    await page.getByRole("button", { name: "Project Options", exact: true }).click();
    await shot("project-menu");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Simple Dev" }).click();
    await shot("simple-tabs");
    await page.getByRole("button", { name: "Pro Dev" }).click();
    await shot("pro-activity");
    await page.locator(".ly-workbench-activity button").first().click();
    await shot("pro-editor-tabs");
    await page.locator(".dv-tab").filter({ hasText: "Terminal" }).first().click();
    await shot("pro-bottom-panel");
    await page.getByRole("button", { name: "Vibe Code" }).click();
    await shot("vibe-conversation");
    await page.getByRole("navigation", { name: "Development surfaces" }).getByRole("button", { name: "Source", exact: true }).click();
    await shot("vibe-inspector");
    await page.getByRole("button", { name: "AI Connections", exact: true }).first().click();
    await page.getByRole("button", { name: "Google Gemini", exact: true }).click();
    await shot("integration-selection");
    await page.getByRole("button", { name: "Close AI Connections" }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await shot("vibe-mobile");
    await page.goto(base);
    await shot("home-mobile");
    await context.close();
  }
} finally { await browser.close(); }
