// Verify the deployed browser workspace in an isolated browser profile.
import { chromium, expect } from "@playwright/test";
const origin = process.env.RUNIUM_PRODUCTION_URL ?? "https://runium.vercel.app";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const response = await page.goto(origin + "/workspace");
  expect(response?.ok()).toBeTruthy();
  const simple = page.getByRole("button", { name: "Simple Dev", exact: true });
  const pro = page.getByRole("button", { name: "Pro Dev", exact: true });
  const vibe = page.getByRole("button", { name: "Vibe Code", exact: true });
  await expect(simple).toBeVisible();
  await simple.click();
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Counter" })).toBeVisible();
  await pro.click();
  await expect(page.getByRole("tree", { name: "Project files" })).toBeVisible();
  await vibe.click();
  await expect(page.getByRole("textbox", { name: "Message Runium" })).toBeVisible();
  await page.getByRole("button", { name: "AI Connections" }).click();
  await expect(page.getByRole("button", { name: "Close AI Connections" })).toBeVisible();
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await simple.click();
  const editor = page.locator(".cm-content").first();
  await editor.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText("\n<!-- production verification -->");
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  await page.reload();
  await expect(page.locator(".cm-content").first()).toContainText("production verification");
  const catalog = await page.request.get(origin + "/api/vibe");
  expect(catalog.ok()).toBeTruthy();
  expect(catalog.headers()["content-type"]).toContain("application/json");
  const body = await catalog.json();
  expect(body.providers).toEqual(expect.arrayContaining([expect.objectContaining({ id: "openai" })]));
  console.log(JSON.stringify({ origin, workspaceStatus: response?.status(), views: true, preview: true, persistence: true, connections: true, vibeApiStatus: catalog.status() }));
} finally { await browser.close(); }
