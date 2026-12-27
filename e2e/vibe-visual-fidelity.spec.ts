import { expect, test } from "@playwright/test";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";
import { mkdir } from "node:fs/promises";

for (const theme of ["light", "dark"] as const) test("conversation hierarchy and review persist · " + theme, async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(value => localStorage.setItem("runium:theme:v1", JSON.stringify({ app: value })), theme);
  const response = "I updated the counter logic and connected the status to the interface.\n\nThe controls now share one calculation.\n\n" +
    JSON.stringify({ changes: [
      { op: "write", path: "counterStatus.js", content: "export const status = n => n > 0 ? 'positive' : 'other';\n" },
      { op: "write", path: "notes.txt", content: "Counter status updated.\n" },
    ] });
  await installVibeProviderMock(page, route => route.fulfill({ contentType: "text/event-stream", body: vibeEventStream(response) }));
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Update the counter status");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.locator(".rn-vibe-header-context strong")).toHaveText("Update the counter status");
  await expect(page.locator(".rn-vibe-message.is-user .rn-vibe-message-meta")).toHaveCount(0);
  const turn = page.locator(".rn-vibe-message.is-assistant").last();
  await expect(turn.getByText("Runium Agent", { exact: true })).toBeVisible();
  await expect(turn.getByText("Completed", { exact: true })).toBeVisible();
  await expect(turn.getByText("2 proposed changes", { exact: true })).toBeVisible();
  const diff = turn.getByLabel("Expand changes in counterStatus.js");
  await diff.click();
  await expect(turn.getByLabel("Inline changes in counterStatus.js", { exact: true })).toContainText("export const status");
  await diff.click();
  const directory = process.env.RUNIUM_VIBE_EVIDENCE;
  if (directory) {
    if (await page.getByRole("button", { name: "Preview", exact: true }).getAttribute("aria-pressed") === "true") await page.getByRole("button", { name: "Preview", exact: true }).click();
    await expect(page.locator(".rn-vibe")).toHaveAttribute("data-inspector-open", "false");
    await page.evaluate(async () => {
      await Promise.all(document.getAnimations().filter(animation => animation.effect?.getTiming().iterations !== Infinity)
        .map(animation => animation.finished.catch(() => undefined)));
    });
    await mkdir(directory, { recursive: true });
    await page.screenshot({ path: directory + "/" + theme + "-review.png" });
  }
  await turn.getByRole("button", { name: "Review changes" }).click();
  await page.getByRole("button", { name: "Accept all", exact: true }).click();
  await expect(turn.getByText("Reviewed changes", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await expect(page.locator(".rn-vibe-message").getByText("Reviewed changes", { exact: true })).toBeVisible();
  await expect(page.locator(".rn-vibe-message").getByText("Applied", { exact: true })).toHaveCount(2);
  if (directory) await page.screenshot({ path: directory + "/" + theme + "-applied-restored.png" });
});
