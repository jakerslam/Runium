import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { strFromU8, unzipSync } from "fflate";
import { dismissHomeInvitation } from "./helpers/homeInvitation";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

test.beforeEach(async ({ isMobile }) => {
  test.skip(!isMobile, "Run with playwright.mobile.config.ts for mobile browser coverage.");
});

test("mobile project editing survives preview, view switching, reload and export", async ({ page }) => {
  await page.goto("/");
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "Create project", exact: true }).click();
  await page.getByLabel("Project name").fill("Mobile workshop");
  await page.getByRole("dialog").getByRole("button", { name: "Create project" }).click();
  await expect(page).toHaveURL(/#\/studio\//);
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  const surfaces = page.getByRole("navigation", { name: "Simple Dev surfaces" });
  await expect(surfaces.getByRole("button", { name: "Editor" })).toHaveAttribute("aria-pressed", "true");
  const edit = async (content: string) => {
    await page.locator(".cs-playground .cm-content:visible").first().click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText(content);
  };
  await edit('<h1>Mobile workshop</h1><button id="action" disabled>Count 0</button><link rel="stylesheet" href="style.css"><script src="script.js"></script>');
  await page.locator(".cs-mobile-tabs").getByRole("button", { name: "style.css" }).click();
  await edit("h1 { color: teal; }");
  await page.locator(".cs-mobile-tabs").getByRole("button", { name: "script.js" }).click();
  await edit('const action = document.getElementById("action"); action.onclick = () => action.textContent = "Count 1"; action.disabled = false;');
  await surfaces.getByRole("button", { name: "Preview" }).click();
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Mobile workshop" })).toBeVisible();
  await page.frameLocator('iframe[title="Runium Preview"]').getByRole("button", { name: "Count 0" }).click();
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("button", { name: "Count 1" })).toBeVisible();
  await surfaces.getByRole("button", { name: "Split" }).click();
  await expect(page.locator(".cs-playground .cm-content:visible").first()).toBeVisible();
  await surfaces.getByRole("button", { name: "Console" }).click();
  await expect(page.locator(".cs-mobile-console")).toBeVisible();
  await page.getByRole("button", { name: "Close console" }).click();
  await page.getByRole("button", { name: "Files", exact: true }).click();
  await page.getByRole("button", { name: "New file", exact: true }).click();
  const input = page.locator(".cp-explorer-create-input");
  await input.fill("extra.css");
  await input.press("Enter");
  await expect(page.locator(".cs-simple-fileview")).toBeHidden();
  const cssTab = page.locator(".cs-mobile-tabs").getByRole("button", { name: "extra.css" });
  if (await cssTab.isVisible()) await cssTab.click();
  const cssEditor = page.locator(".cs-playground .cm-content:visible").first();
  await cssEditor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("h1 { color: teal; }");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await expect(page.getByRole("region", { name: "Vibe Code workspace" })).toBeVisible();
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Simple Dev", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.locator(".rn-project-submenu").filter({ hasText: "Export" }).locator("summary").click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Source ZIP", exact: true }).click();
  const path = await (await download).path();
  const files = unzipSync(await readFile(path!));
  expect(strFromU8(files["index.html"]!)).toContain("Mobile workshop");
  expect(strFromU8(files["style.css"]!)).toContain("color: teal");
  expect(strFromU8(files["script.js"]!)).toContain("Count 1");
  expect(strFromU8(files["extra.css"]!)).toContain("color: teal");
});

test("mobile menus and surfaces fit narrow and landscape layouts", async ({ page }) => {
  for (const viewport of [{ width: 320, height: 700 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/workspace?workspace=playground");
    await page.getByRole("button", { name: "More workspace actions" }).click();
    await expect(page.getByRole("button", { name: "Project settings" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("navigation", { name: "Simple Dev surfaces" }).getByRole("button", { name: "Split" }).click();
    await expect(page.getByTitle("Runium Preview")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
    await page.getByRole("navigation", { name: "Vibe workspace surface" }).getByRole("button", { name: "More" }).click();
    await page.getByRole("button", { name: "Execution progress" }).click();
    await expect(page.getByText("Execution progress", { exact: true }).first()).toBeVisible();
  }
});

test("keyboard viewport minimizes split until preview is pinned", async ({ page }) => {
  await page.goto("/workspace?workspace=playground");
  const surfaces = page.getByRole("navigation", { name: "Simple Dev surfaces" });
  await surfaces.getByRole("button", { name: "Split" }).click();
  await page.locator(".cs-playground .cm-content:visible").first().click();
  await page.evaluate(() => {
    Object.defineProperty(window.visualViewport!, "height", { configurable: true, value: 400 });
    window.visualViewport!.dispatchEvent(new Event("resize"));
  });
  await expect(page.locator("html")).toHaveAttribute("data-mobile-keyboard", "open");
  await expect(surfaces.getByRole("button", { name: "Editor" })).toHaveAttribute("aria-pressed", "true");
  await surfaces.getByRole("button", { name: "Pin preview" }).evaluate((button: HTMLButtonElement) => button.click());
  await expect(surfaces.getByRole("button", { name: "Split" })).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => {
    Reflect.deleteProperty(window.visualViewport!, "height");
    window.visualViewport!.dispatchEvent(new Event("resize"));
  });
  await expect(page.locator("html")).not.toHaveAttribute("data-mobile-keyboard", "open");
});

test("mobile Vibe connection and proposed changes can be reviewed and applied", async ({ page }) => {
  const response = "Here is the file. " + JSON.stringify({ changes: [{ op: "write", path: "notes.txt", content: "Mobile notes" }] });
  await installVibeProviderMock(page, route => route.fulfill({ contentType: "text/event-stream", body: vibeEventStream(response) }));
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Use model", exact: true }).click();
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Create notes");
  await expect(page.getByRole("button", { name: "Send message" })).toBeEnabled();
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("1 proposed change", { exact: true })).toBeVisible();
  await page.getByRole("navigation", { name: "Vibe workspace surface" }).getByRole("button", { name: /Changes/ }).click();
  await page.getByText("View diff", { exact: true }).click();
  await expect(page.getByLabel("Diff for notes.txt")).toContainText("Mobile notes");
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  await page.getByRole("navigation", { name: "Vibe workspace surface" }).getByRole("button", { name: "Chat" }).click();
  await expect(page.getByText("Changes reviewed", { exact: true })).toBeVisible();
});
