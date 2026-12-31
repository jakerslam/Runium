import { expect, test } from "@playwright/test";
import { acceptRuniumDialog } from "./helpers/runiumSelect";
import { clickProjectSubmenuAction } from "./helpers/projectMenu";
import { openSimpleFile } from "./helpers/simpleFile";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

test("a project survives edits through all four development views", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await installVibeProviderMock(page, route => route.fulfill({
    contentType: "text/event-stream",
    body: vibeEventStream("Add the project notes. " + JSON.stringify({
      changes: [{ op: "write", path: "notes.txt", content: "Cross-view notes\n" }],
    })),
  }));
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  await clickProjectSubmenuAction(page, "New project", "Web project");
  await acceptRuniumDialog(page, "Cross-view release check");
  const view = (name: string) => page.getByRole("button", { name, exact: true });
  await view("Simple Dev").click();
  await openSimpleFile(page, "index.html");
  const editor = page.getByRole("textbox", { name: "Code editor index.html" });
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("<!doctype html>\n<html><body><h1>Counter</h1><p>Simple view edit</p></body></html>");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  await view("Pro Dev").click();
  await expect(editor).toContainText("Simple view edit");
  await editor.press("ControlOrMeta+End");
  await page.keyboard.insertText("\n<!-- Pro view edit -->");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();

  await view("Vibe Code").click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Add project notes.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("1 proposed change", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Changes (1)" }).click();
  await expect(page.getByLabel("Diff for notes.txt")).toContainText("Cross-view notes");
  await page.getByRole("button", { name: "Accept", exact: true }).click();

  await view("Visual Dev").click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  const canvas = page.frameLocator('iframe[title="Visual Dev canvas"]');
  await canvas.getByRole("heading", { name: "Counter" }).click({ timeout: 60000 });
  await workspace.getByText("Source and text editing").click();
  await workspace.getByLabel("Property type").selectOption("text");
  await workspace.getByLabel("Text", { exact: true }).fill("Release counter");
  await workspace.getByRole("button", { name: "Preview change" }).click();
  await workspace.getByRole("button", { name: "Apply and save" }).click();
  await expect(workspace.getByRole("status")).toContainText("Source change saved.");
  await expect(canvas.getByRole("heading", { name: "Release counter" })).toBeVisible();
  await view("Pro Dev").click();
  await view("Simple Dev").click();
  await openSimpleFile(page, "index.html");
  await expect(editor).toContainText("Release counter");
  await expect(editor).toContainText("Simple view edit");
  await expect(editor).toContainText("Pro view edit");
  await page.reload();
  await view("Simple Dev").click();
  await openSimpleFile(page, "index.html");
  await expect(editor).toContainText("Release counter");
  await openSimpleFile(page, "notes.txt");
  await expect(page.getByRole("textbox", { name: "Code editor notes.txt" })).toContainText("Cross-view notes");
});
