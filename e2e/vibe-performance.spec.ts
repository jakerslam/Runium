import { expect, test } from "@playwright/test";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

test("measure Vibe navigation and long conversation rendering", async ({ page }, testInfo) => {
  const response = Array.from({ length: 120 }, (_, i) => "### Section " + i + "\n\nReview the source and preserve existing behavior.").join("\n\n");
  await installVibeProviderMock(page, route => route.fulfill({ contentType: "text/event-stream", body: vibeEventStream(response) }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  const timings: Record<string, number> = {};
  const measure = async (name: string, action: () => Promise<void>) => {
    const start = performance.now();
    await action();
    timings[name] = Math.round(performance.now() - start);
  };
  await measure("openVibeMs", async () => {
    await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
    await expect(page.getByLabel("Message Runium")).toBeVisible();
  });
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByLabel("Message Runium").fill("Review the architecture");
  await measure("longResponseMs", async () => {
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.locator(".rn-vibe-message.is-assistant")).toContainText("Section 119");
  });
  for (const name of ["Preview", "Source", "Changes", "Terminal", "Progress"]) {
    await measure("open" + name + "Ms", async () => {
      const button = page.getByRole("navigation", { name: "Development surfaces" }).getByRole("button", { name, exact: true });
      if (await button.getAttribute("aria-pressed") !== "true") await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
    });
  }
  await testInfo.attach("vibe-interaction-timings", { body: JSON.stringify(timings, null, 2), contentType: "application/json" });
  console.log("VIBE_TIMINGS " + JSON.stringify(timings));
});
