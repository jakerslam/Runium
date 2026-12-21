import { expect, test } from "@playwright/test";

test("workspace startup and reload readiness baseline", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const samples: number[] = [];
  for (let sample = 0; sample < 3; sample++) {
    const started = Date.now();
    await page.goto("/");
    await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toBeVisible();
    samples.push(Date.now() - started);
    if (sample === 0) await page.screenshot({ path: "test-results/dx-startup-ready.png", fullPage: true });
  }
  const sorted = [...samples].sort((a, b) => a - b);
  console.info("[DX benchmark] workspaceReadyMs=" + samples.join(","));
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ workspaceReadyMs: samples, medianMs: sorted[1], p95Ms: sorted[2] }) });
  expect(sorted[2]).toBeLessThan(8_000);
});
