import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { acceptRuniumDialog } from "./helpers/runiumSelect";
import { clickProjectSubmenuAction } from "./helpers/projectMenu";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

test("review and edit a bounded Runium source import across views", async ({ page }) => {
  const path = "src/runtime/codeStudioDiff.ts";
  const original = execFileSync("git", ["show", "HEAD:" + path], { encoding: "utf8" });
  const archive = execFileSync("git", ["archive", "--format=zip", "HEAD", path]);
  const updated = original + "\n// Vibe dogfood review marker\n";
  await installVibeProviderMock(page, (route, request) => {
    expect(JSON.stringify(request.messages)).toContain("Compare");
    return route.fulfill({ contentType: "text/event-stream", body: vibeEventStream(
      "Add a review marker. " + JSON.stringify({ changes: [{ op: "write", path, content: updated }] }),
    ) });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  await clickProjectSubmenuAction(page, "New project", "Web project");
  await acceptRuniumDialog(page, "Runium source review");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  if (!await page.getByRole("button", { name: "Explorer actions" }).isVisible()) {
    await page.getByRole("button", { name: "Files", exact: true }).click();
  }
  await page.getByRole("button", { name: "Explorer actions" }).click();
  await page.getByRole("menuitem", { name: "Import ZIP", exact: true }).click();
  await page.locator('input[type="file"][accept=".zip,application/zip"]').last().setInputFiles({
    name: "runium-source.zip", mimeType: "application/zip", buffer: archive,
  });
  await expect(page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "codeStudioDiff.ts", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("button", { name: "New task" }).click();
  await acceptRuniumDialog(page, "Review line comparison");
  await acceptRuniumDialog(page, "Preserve bounded comparisons");
  await page.getByRole("button", { name: "Attach context" }).click();
  await page.getByRole("searchbox", { name: "Search project context" }).fill(path);
  await page.getByRole("checkbox", { name: path }).check();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Compare the bounded line diff and add a review marker.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("1 proposed change", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Changes (1)" }).click();
  await expect(page.getByLabel("Diff for " + path)).toContainText("Vibe dogfood review marker");
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  await page.getByRole("button", { name: "Source", exact: true }).click();
  await page.getByRole("button", { name: "codeStudioDiff.ts", exact: true }).click();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  if (!await page.getByRole("textbox", { name: "Code editor " + path }).isVisible()) {
    const source = page.getByRole("button", { name: "Source", exact: true });
    if (await source.getAttribute("aria-pressed") !== "true") await source.click();
  }
  await page.getByRole("button", { name: "codeStudioDiff.ts", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "Code editor " + path });
  await expect(editor).toBeVisible();
  await editor.press("ControlOrMeta+f");
  await page.getByRole("textbox", { name: "Find" }).fill("Vibe dogfood review marker");
  await page.getByRole("button", { name: "next", exact: true }).click();
  await expect(editor).toContainText("Vibe dogfood review marker");
});
