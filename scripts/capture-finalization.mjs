import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const base = process.env.RUNIUM_CAPTURE_URL ?? "http://127.0.0.1:5491";
const output = process.env.RUNIUM_CAPTURE_DIR ?? "docs/quality/evidence/finalization";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: theme });
    await page.addInitScript(theme => localStorage.setItem("runium:theme:v1", JSON.stringify({ app: theme, editor: "match", terminal: "match" })), theme);
    const capture = async name => {
      await page.waitForTimeout(500);
      await page.screenshot({ path: output + "/" + theme + "-" + name + ".png" });
    };
    await page.goto(base + "/#/home/overview");
    await page.getByRole("navigation", { name: "Home navigation" }).waitFor();
    await capture("home");
    for (const [route, name] of [["library", "library"], ["settings", "settings"], ["integrations", "integrations"], ["development", "coordination"]]) {
      await page.goto(base + "/?capture=" + name + "#/home/" + route);
      await page.locator(".home-main, .dc-root, .home-integrations, .settings-page").first().waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
      if (name === "coordination") {
        await page.getByRole("button", { name: "Local only" }).click();
        await page.getByText("Loading coordination data…").waitFor({ state: "hidden" });
      }
      await capture(name);
    }
    await page.goto(base + "/workspace");
    for (const [label, name] of [["Simple Dev", "simple"], ["Pro Dev", "pro"], ["Vibe Code", "vibe"]]) {
      await page.getByRole("button", { name: label, exact: true }).click();
      if (name === "vibe") await page.getByRole("textbox", { name: "Message Runium" }).waitFor();
      else if (name === "pro") await page.getByRole("tree", { name: "Project files" }).waitFor();
      else await page.getByRole("textbox", { name: /Code editor/ }).first().waitFor();
      await capture(name);
    }
    await page.getByRole("button", { name: "Project Options" }).click();
    await capture("project-menu");
    await page.keyboard.press("Escape");
    await page.close();
  }
} finally { await browser.close(); }
