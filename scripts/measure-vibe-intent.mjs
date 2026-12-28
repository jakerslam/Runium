// Compare first Vibe entry with and without prior keyboard focus in Chromium.
import { chromium, expect } from "@playwright/test";

const url = process.env.RUNIUM_DOGFOOD_URL || "http://127.0.0.1:5298/";
const browser = await chromium.launch();
const samplesMs = { immediate: [], afterFocus: [] };
try {
  for (let i = 0; i < 3; i++) for (const kind of Object.keys(samplesMs)) {
    const page = await browser.newPage();
    await page.goto(new URL("/workspace", url).href);
    const vibe = page.getByRole("button", { name: "Vibe Code", exact: true });
    await expect(vibe).toBeVisible();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false, latency: 150, downloadThroughput: 250000, uploadThroughput: 125000,
    });
    if (kind === "afterFocus") {
      const response = page.waitForResponse(r => /CodeStudioVibeWorkspace[-.]/.test(r.url()) && r.ok());
      await vibe.focus();
      await (await response).finished();
    }
    const start = performance.now();
    await vibe.click();
    await expect(page.getByLabel("Message Runium")).toBeVisible();
    samplesMs[kind].push(Math.round(performance.now() - start));
    await page.close();
  }
  console.log(JSON.stringify({ url, latencyMs: 150, downloadBytesPerSecond: 250000,
    uploadBytesPerSecond: 125000, samplesMs }, null, 2));
} finally {
  await browser.close();
}
