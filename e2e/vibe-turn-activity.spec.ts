import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

for (const theme of ["light", "dark"] as const) test("activity and proposed files remain accessible beside their response · " + theme, async ({ page }) => {
  await page.addInitScript(value => localStorage.setItem("runium:theme:v1", JSON.stringify({ app: value })), theme);
  const response = "Updated the counter.\n\n" + JSON.stringify({ changes: [
    { op: "write", path: "counter.js", content: "export const count = 1;\n" },
    { op: "write", path: "notes.txt", content: "Counter updated.\n" },
  ] });
  await installVibeProviderMock(page, route => route.fulfill({ contentType: "text/event-stream", body: vibeEventStream(response) }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Update the counter");
  await page.getByRole("button", { name: "Send message" }).click();
  const turn = page.locator(".rn-vibe-message.is-assistant").last();
  await expect(turn.getByText("2 proposed changes", { exact: true })).toBeVisible();
  await expect(turn.getByText("counter.js", { exact: true })).toBeVisible();
  const activity = turn.getByText("Changes awaiting review", { exact: true });
  await activity.click();
  await expect(turn.getByText("counter.js, notes.txt", { exact: true })).toBeVisible();
  const results = await new AxeBuilder({ page }).include(".rn-vibe-turn-activity").analyze();
  expect(results.violations).toEqual([]);
  await turn.getByTitle("Review counter.js").click();
  await expect(page.getByRole("button", { name: "Accept", exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Reject all", exact: true }).click();
  await expect(turn.getByText("2 proposed changes", { exact: true })).toHaveCount(0);
});
