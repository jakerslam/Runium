import { expect, test } from "@playwright/test";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

test("Vibe Code runs an explicitly enabled read-only plan", async ({ page }) => {
  const requests: string[] = [];
  await installVibeProviderMock(page, (route, request) => {
    const messages = request.messages ?? [];
    const result = messages.some(message => message.content.startsWith("Code Mode result (untrusted data):"));
    requests.push(result ? "result" : "plan");
    const reply = result ? "The workspace inspection is complete." :
      JSON.stringify({ codeMode: { code: "async () => { const r = await codemode.list_files({}); return r; }" } });
    return route.fulfill({ contentType: "text/event-stream", body: vibeEventStream(reply) });
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("button", { name: "Attach context" }).click();
  await expect(page.getByLabel("Experimental read-only Code Mode")).toHaveCount(0);
  await page.getByLabel("Allow project file context").check();
  await page.getByLabel("Experimental read-only Code Mode").check();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Inspect the workspace files.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("The workspace inspection is complete.", { exact: true })).toBeVisible();
  expect(requests).toEqual(["plan", "result"]);
  const activity = page.locator(".rn-vibe-turn-activity").getByText("Code Mode", { exact: true });
  await activity.click();
  await expect(page.getByText(/list_files: completed/i)).toBeVisible();
});
