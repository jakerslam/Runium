import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

// Run against each revision with RUNIUM_VIBE_EVIDENCE and RUNIUM_VIBE_PHASE set.
for (const theme of ["light", "dark"] as const) test("locked conversation comparison · " + theme, async ({ page }) => {
  const directory = process.env.RUNIUM_VIBE_EVIDENCE;
  const phase = process.env.RUNIUM_VIBE_PHASE;
  test.skip(!directory || !phase, "Set evidence directory and comparison phase.");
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
  const resize = page.getByRole("separator", { name: "Resize conversation sidebar" });
  await resize.focus();
  for (let i = 0; i < 15; i++) {
    const width = Number(await resize.getAttribute("aria-valuenow"));
    if (width === 312) break;
    await resize.press(width < 312 ? "ArrowRight" : "ArrowLeft");
  }
  await expect(resize).toHaveAttribute("aria-valuenow", "312");
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Update the counter status");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("2 proposed changes", { exact: true })).toBeVisible();
  const preview = page.getByRole("button", { name: "Preview", exact: true });
  if (await preview.getAttribute("aria-pressed") === "true") await preview.click();
  await expect(page.locator(".rn-vibe")).toHaveAttribute("data-inspector-open", "false");
  await page.evaluate(async () => {
    await Promise.all(document.getAnimations().filter(animation => animation.effect?.getTiming().iterations !== Infinity)
      .map(animation => animation.finished.catch(() => undefined)));
  });
  await mkdir(directory!, { recursive: true });
  await page.screenshot({ path: directory + "/" + phase + "-" + theme + "-locked.png" });
});
