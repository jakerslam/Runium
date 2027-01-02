import { chromium } from "@playwright/test";
import { startNativeService } from "../experimental/native-runtime/server.mjs";
import { mkdtemp, rm, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
const parent = await mkdtemp(path.join(tmpdir(), "runium-checkout-replay-"));
const origin = process.env.RUNIUM_STUDIO_ORIGIN || "http://127.0.0.1:5192";
const checkout = await realpath(process.cwd());
const report = { checks: {}, elapsedMs: {}, limitations: ["Isolated snapshot excludes Git history."] };
const start = Date.now();
let service, browser, code;
const mark = name => { report.checks[name] = true; report.elapsedMs[name] = Date.now() - start; };
try {
  service = await startNativeService({ parent, origin, checkouts: [checkout], onReady: c => { code = c; } });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(origin + "/workspace");
  await page.getByRole("button", { name: "Pro Dev" }).click();
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("region", { name: "Utilities" }).getByRole("button", { name: "Project settings", exact: true }).click();
  await page.getByRole("button", { name: /Native Local development/ }).click();
  await page.getByLabel("Native pairing code").fill(code);
  await page.getByRole("button", { name: "Pair companion" }).click();
  await page.getByRole("button", { name: /Review local checkout/ }).click({ timeout: 60000 });
  mark("checkoutReviewed");
  await page.getByRole("button", { name: "Authorize snapshot" }).click();
  await page.getByRole("button", { name: "Review install" }).waitFor({ timeout: 180000 });
  mark("snapshot");
  await page.getByRole("button", { name: "Review install" }).click();
  await page.getByRole("button", { name: "Confirm install" }).click();
  await page.locator(".rn-native-settings summary").filter({ hasText: /install · (exited|failed)/ }).waitFor({ timeout: 600000 });
  const install = await page.locator(".rn-native-settings details").first().textContent();
  if (!install.includes("exit 0")) throw Error("Install failed: " + install.slice(-1500));
  mark("install");
  for (const kind of ["test", "build", "dev"]) {
    await page.getByRole("button", { name: "Review " + kind, exact: true }).click();
    await page.getByRole("button", { name: "Confirm " + kind, exact: true }).click();
    if (kind === "dev") {
      await page.getByText("Open native preview").waitFor({ timeout: 120000 });
      mark("preview");
      await page.getByRole("button", { name: "Stop dev" }).click();
      mark("shutdown");
    } else {
      await page.locator(".rn-native-settings summary").filter({ hasText: new RegExp(kind + " · (exited|failed)") }).waitFor({ timeout: 600000 });
      const result = await page.locator(".rn-native-settings details").last().textContent();
      if (!result.includes("exit 0")) throw Error(kind + " failed: " + result.slice(-1500));
      mark(kind);
    }
  }
} catch (error) {
  report.error = String(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  await service?.close();
  await rm(parent, { recursive: true, force: true });
  if (process.env.RUNIUM_REPLAY_REPORT) await writeFile(process.env.RUNIUM_REPLAY_REPORT, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
}
