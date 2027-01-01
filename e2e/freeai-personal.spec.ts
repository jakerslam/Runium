import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";

for (const approved of [false, true]) {
  test(`FreeAI personal setup respects the authorization gate (${approved ? "approved fixture" : "default"})`, async ({ page }) => {
    await page.route("**/api/vibe", async route => {
      if (route.request().method() === "GET") return route.fulfill({ json: { providers: approved ? [{ id: "freeai" }] : [] } });
      const body = route.request().postDataJSON();
      expect(body.provider).toBe("freeai");
      expect(body.action).toBe("models");
      expect(route.request().headers()["x-runium-provider-key"]).toBe("fixture-personal-token");
      return route.fulfill({ json: { models: [{ id: "auto/coding:free", name: "Free coding" }] } });
    });
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
    await page.getByRole("button", { name: "AI Connections", exact: true }).click();
    await page.getByRole("button", { name: /AI models/ }).click();
    await page.getByRole("button", { name: /FreeAI.com/ }).click();
    if (!approved) {
      await expect(page.getByRole("status").filter({ hasText: "awaiting provider authorization" })).toBeVisible();
      await expect(page.getByLabel("API key", { exact: true })).toHaveCount(0);
      if (process.env.RUNIUM_FREE_AI_EVIDENCE) {
        await mkdir(process.env.RUNIUM_FREE_AI_EVIDENCE, { recursive: true });
        await page.screenshot({ path: process.env.RUNIUM_FREE_AI_EVIDENCE + "/freeai-authorization-pending.png" });
      }
      return;
    }
    await page.getByLabel("API key", { exact: true }).fill("fixture-personal-token");
    await page.getByRole("button", { name: "Connect", exact: true }).click();
    await expect(page.getByRole("button", { name: "Use model" })).toBeVisible();
    await page.getByRole("button", { name: "Use model" }).click();
  });
}
