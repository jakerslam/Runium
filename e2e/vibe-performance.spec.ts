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

test("measure warm thread navigation and large proposal review", async ({ page }, testInfo) => {
  const content = Array.from({ length: 1200 }, (_, i) => "export const item" + i + " = " + i + ";").join("\n");
  await installVibeProviderMock(page, route => route.fulfill({
    contentType: "text/event-stream",
    body: vibeEventStream(JSON.stringify({ changes: [{ op: "write", path: "large.ts", content }] })),
  }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  const input = page.getByRole("textbox", { name: "Message Runium" });
  await input.fill("Add a large generated source file");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("1 proposed change", { exact: true })).toBeVisible();
  const start = performance.now();
  await page.getByRole("button", { name: "Changes (1)" }).click();
  await expect(page.getByLabel("Diff for large.ts")).toContainText("item1199");
  const largeDiffMs = Math.round(performance.now() - start);
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  await page.getByRole("button", { name: "New conversation", exact: true }).first().click();
  await input.fill("Second draft");
  const sidebar = page.getByRole("complementary", { name: "Conversation sidebar" });
  const first = sidebar.getByRole("button", { name: /^Add a large generated source file/ });
  await first.click();
  const warm: number[] = [];
  for (let i = 0; i < 4; i++) {
    const t = performance.now();
    await sidebar.getByRole("button", { name: "New conversation", exact: true }).first().click();
    await expect(input).toHaveValue("");
    await first.click();
    await expect(page.getByText("Add a large generated source file", { exact: true }).first()).toBeVisible();
    warm.push(Math.round(performance.now() - t));
  }
  const timings = { largeDiffMs, warmRoundTripMs: warm };
  await testInfo.attach("vibe-warm-timings", { body: JSON.stringify(timings), contentType: "application/json" });
  console.log("VIBE_WARM_TIMINGS " + JSON.stringify(timings));
});

test("measure repeated development view switching and heap usage", async ({ page, context }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  const vibe = page.getByRole("button", { name: "Vibe Code", exact: true });
  await vibe.click();
  const input = page.getByRole("textbox", { name: "Message Runium" });
  await input.fill("Keep this draft across views");
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  const heap = async () => {
    await cdp.send("HeapProfiler.collectGarbage");
    const result = await cdp.send("Performance.getMetrics") as { metrics: { name: string; value: number }[] };
    return result.metrics.find(metric => metric.name === "JSHeapUsedSize")?.value ?? 0;
  };
  const switchViews = async () => {
    await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
    await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
    await vibe.click();
    await expect(input).toHaveValue("Keep this draft across views");
  };
  await switchViews();
  await switchViews();
  const before = await heap();
  const switches: number[] = [];
  let midpoint = before;
  for (let i = 0; i < 10; i++) {
    const start = performance.now();
    await switchViews();
    switches.push(Math.round(performance.now() - start));
    if (i === 4) midpoint = await heap();
  }
  const after = await heap();
  await cdp.detach();
  const measurement = { beforeHeapBytes: before, midpointHeapBytes: midpoint, afterHeapBytes: after, switchRoundTripMs: switches };
  await testInfo.attach("vibe-view-switching", { body: JSON.stringify(measurement), contentType: "application/json" });
  console.log("VIBE_SWITCH_TIMINGS " + JSON.stringify(measurement));
});
