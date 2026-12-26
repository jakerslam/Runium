import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

for (const theme of ["light", "dark"] as const) {
  test("task workspace visual evidence · " + theme, async ({ page }) => {
    const directory = process.env.RUNIUM_VIBE_TASK_EVIDENCE;
    test.skip(!directory, "Set RUNIUM_VIBE_TASK_EVIDENCE to an output directory.");
    await mkdir(directory!, { recursive: true });
    await page.addInitScript(value => localStorage.setItem("runium:theme:v1", JSON.stringify({ app: value })), theme);
    await page.setViewportSize({ width: 1440, height: 900 });
    await installVibeProviderMock(page, route => route.fulfill({
      contentType: "text/event-stream",
      body: vibeEventStream("## Import review\n\nThe parser preserves file names. Add a regression test for nested paths."),
    }));
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
    await connectVibe(page);
    await page.getByRole("button", { name: "Close AI Connections" }).click();
    const sidebar = page.getByRole("complementary", { name: "Conversation sidebar" });
    await sidebar.getByRole("button", { name: "New task" }).click();
    await page.getByRole("textbox", { name: "Value" }).fill("Import improvements");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("textbox", { name: "Value" }).fill("Preserve nested file paths.");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("button", { name: "Attach context" }).click();
    await page.getByRole("button", { name: /Attach active file/ }).click();
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await page.getByRole("textbox", { name: "Message Runium" }).fill("Inspect the import parser");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByRole("button", { name: "Share with task" })).toBeVisible();
    await page.getByRole("button", { name: "Share with task" }).click();
    await sidebar.getByRole("button", { name: "New thread" }).click();
    await page.getByRole("textbox", { name: "Value" }).fill("Regression review");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("textbox", { name: "Message Runium" }).fill("Review the proposed test coverage");
    await page.screenshot({ path: directory + "/" + theme + "-tasks.png" });
  });
}
