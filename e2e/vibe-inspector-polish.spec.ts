import { expect, test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

async function selectInspector(page: Page, name: string) {
  const button = page.getByRole("button", { name: new RegExp("^" + name + "(?:$| \\()") });
  if (await button.getAttribute("aria-pressed") !== "true") await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
}

for (const theme of ["light", "dark"] as const) {
  test("Vibe inspector continuity and evidence · " + theme, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(value => localStorage.setItem("runium:theme:v1", JSON.stringify({ app: value })), theme);
    const response = "I can update the heading.\n\n" + JSON.stringify({ changes: [
      { op: "write", path: "inspector-note.html", content: "<!doctype html>\n<html><body><h1>Updated heading</h1></body></html>\n" }
    ] });
    await installVibeProviderMock(page, route => route.fulfill({ contentType: "text/event-stream", body: vibeEventStream(response) }));
    const directory = process.env.RUNIUM_INSPECTOR_EVIDENCE;
    if (directory) await mkdir(directory + "/" + theme, { recursive: true });
    const shot = async (name: string) => {
      if (!directory) return;
      const only = process.env.RUNIUM_INSPECTOR_EVIDENCE_ONLY;
      if (only && !only.split(",").includes(name)) return;
      await page.evaluate(async () => {
        await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        await Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => undefined)));
      });
      await page.screenshot({ path: directory + "/" + theme + "/" + name + ".png" });
    };
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
    if (process.env.RUNIUM_INSPECTOR_LOCK_WIDTH) await page.locator(".rn-vibe").evaluate((el, width) => {
      (el as HTMLElement).style.setProperty("--vibe-inspector-width", width + "px");
    }, process.env.RUNIUM_INSPECTOR_LOCK_WIDTH);
    await shot("01-new-conversation");
    await selectInspector(page, "Preview"); await shot("03-preview");
    await selectInspector(page, "Source"); await shot("04-source");
    const collapse = page.getByRole("button", { name: "Collapse Explorer", exact: true });
    if (await collapse.count()) { await collapse.click(); await shot("05-source-collapsed"); await page.getByRole("button", { name: "Open Explorer", exact: true }).click(); }
    await selectInspector(page, "Changes");
    await expect(page.getByText("Inspecting Git…")).toBeHidden();
    await shot("06-changes-empty");
    await selectInspector(page, "Terminal"); await shot("09-terminal");
    await selectInspector(page, "Progress"); await shot("10-progress-empty");
    await page.getByRole("button", { name: "AI Connections" }).click();
    await shot("12-connection");
    await page.getByRole("button", { name: "Close AI Connections" }).click();
    await connectVibe(page);
    await page.getByRole("button", { name: "Use model", exact: true }).click();
    await page.getByRole("textbox", { name: "Message Runium" }).fill("Update the heading");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("1 proposed change", { exact: true })).toBeVisible();
    await shot("02-populated-conversation");
    await selectInspector(page, "Changes"); await shot("07-changes-pending");
    const diff = page.locator(".rn-inspector-diff > summary").first();
    if (await diff.count()) await diff.click();
    await shot("08-expanded-diff");
    await selectInspector(page, "Progress"); await shot("11-progress-populated");
    for (const name of ["Preview", "Source", "Terminal", "Changes", "Progress", "Preview"]) await selectInspector(page, name);
    await page.setViewportSize({ width: 1280, height: 800 }); await shot("13-narrow");
    const resize = page.getByRole("separator", { name: "Resize development panel" });
    const divider = await resize.boundingBox();
    if (divider) {
      await page.mouse.move(divider.x + divider.width / 2, divider.y + 20);
      await page.mouse.down();
      await page.mouse.move(divider.x - 50, divider.y + 20, { steps: 5 });
      await page.mouse.up();
    }
    await page.getByRole("button", { name: "Preview", exact: true }).focus();
    await shot("14-resized");
  });
}

test("inspector switching preserves source selection, draft, preview and terminal", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Keep this draft");
  await selectInspector(page, "Preview");
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await preview.getByRole("button", { name: "+", exact: true }).click();
  await selectInspector(page, "Source");
  const assets = page.locator(".rn-vibe-explorer-assets");
  await assets.locator("summary").click();
  await expect(assets).toHaveAttribute("open", "");
  await assets.locator("summary").click();
  await page.getByRole("button", { name: "Explorer actions" }).click();
  await expect(page.getByRole("menuitem", { name: "Select paths" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "script.js", exact: true }).click();
  await page.getByRole("button", { name: "Collapse Explorer" }).click();
  await expect(page.locator(".rn-inspector-editor > header")).toContainText("script.js");
  await selectInspector(page, "Terminal");
  const terminal = page.getByRole("application", { name: /Terminal session/ });
  await terminal.locator("textarea").focus();
  await page.keyboard.type("pwd");
  await page.keyboard.press("Enter");
  await selectInspector(page, "Changes");
  await selectInspector(page, "Progress");
  await selectInspector(page, "Source");
  await page.getByRole("button", { name: "Open Explorer" }).click();
  await expect(page.locator(".rn-inspector-editor > header")).toContainText("script.js");
  await selectInspector(page, "Terminal");
  await expect(terminal).toBeVisible();
  await selectInspector(page, "Preview");
  await expect(preview.getByText("1", { exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Message Runium" })).toHaveValue("Keep this draft");
});

test("inspector layout remains usable at desktop and narrow widths", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  for (const viewport of [{ width: 1920, height: 1080 }, { width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 900, height: 700 }]) {
    await page.setViewportSize(viewport);
    await selectInspector(page, "Source");
    const editor = page.locator(".rn-inspector-editor-body");
    await expect(editor).toBeVisible();
    expect((await editor.boundingBox())!.width).toBeGreaterThan(90);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await selectInspector(page, "Preview");
  }
  await page.setViewportSize({ width: 390, height: 700 });
  await expect(page.getByRole("button", { name: "Chat", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});

test("terminal updates its appearance without replacing the session", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("runium:theme:v1", JSON.stringify({ app: "light", terminal: "dark" })));
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await selectInspector(page, "Terminal");
  const terminal = page.getByRole("application", { name: /Terminal session/ });
  await expect(terminal).toBeVisible();
  const handle = await terminal.elementHandle();
  await expect(page.locator(".xterm-viewport").last()).toHaveCSS("background-color", "rgb(17, 17, 17)");
  await page.evaluate(() => {
    document.documentElement.dataset.terminalTheme = "light";
    window.dispatchEvent(new CustomEvent("runium:theme-change", { detail: { app: "light", editor: "light", terminal: "light" } }));
  });
  await expect(page.locator(".xterm-viewport").last()).toHaveCSS("background-color", "rgb(243, 243, 243)");
  expect(await handle!.evaluate(el => el.isConnected)).toBe(true);
});
