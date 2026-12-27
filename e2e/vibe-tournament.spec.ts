import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

// Populate the real conversation UI through its normal actions. The same
// scenario is used for both themes and for evidence captures.
for (const theme of ["light", "dark"] as const) test("Vibe tournament scenario · " + theme, async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(value => localStorage.setItem("runium:theme:v1", JSON.stringify({ app: value })), theme);
  await installVibeProviderMock(page, (route, request) => {
    const prompt = request.messages?.filter(message => message.role === "user").at(-1)?.content ?? "";
    const reply = prompt.startsWith("Add a status message")
      ? "I added a status helper and connected it to the counter update. The increment, decrement and reset controls all keep their existing behavior.\n\nThe proposed changes are ready for your review.\n\n" +
        JSON.stringify({ changes: [
          { op: "write", path: "counterStatus.js", content: "export function status(n) {\n  if (n > 0) return 'Positive';\n  if (n < 0) return 'Negative';\n  return 'Zero';\n}\n" },
          { op: "write", path: "script.js", content: "import { status } from './counterStatus.js';\nconst render = () => {\n  output.textContent = status(count);\n};\n" },
        ] })
      : "Project analysis complete.";
    return route.fulfill({ contentType: "text/event-stream", body: vibeEventStream(reply) });
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  const input = page.getByRole("textbox", { name: "Message Runium" });
  const send = page.getByRole("button", { name: "Send message" });
  for (const prompt of ["Initial counter setup", "Inspect button handlers"]) {
    await input.fill(prompt);
    await send.click();
    await expect(page.getByText("Project analysis complete.", { exact: true }).last()).toBeVisible();
    await page.getByRole("button", { name: "New conversation" }).click();
  }
  await page.getByRole("button", { name: "Attach context" }).click();
  await page.getByRole("button", { name: "Select safe files" }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await input.fill("Add a status message for positive, negative and zero counts. Keep the existing controls.");
  await send.click();
  await expect(page.getByText("2 proposed changes", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Rename active conversation" }).click();
  await page.getByRole("dialog").getByRole("textbox", { name: "Value" }).fill("Counter status");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  if (await page.getByRole("button", { name: "Preview", exact: true }).getAttribute("aria-pressed") === "true")
    await page.getByRole("button", { name: "Preview", exact: true }).click();
  await page.getByRole("button", { name: "Remove all project files" }).click();
  await page.mouse.move(1425, 700);
  const directory = process.env.RUNIUM_TOURNAMENT_EVIDENCE;
  if (directory) {
    await mkdir(directory, { recursive: true });
    await page.screenshot({ path: directory + "/implemented-scenario-" + theme + ".png" });
  }
  await page.getByRole("button", { name: "Review changes" }).click();
  await page.getByRole("button", { name: "Accept all" }).click();
  await expect(page.getByText("Reviewed changes", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Reviewed changes", { exact: true })).toBeVisible({ timeout: 20000 });
});
