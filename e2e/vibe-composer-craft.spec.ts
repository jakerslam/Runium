import { expect, test } from "@playwright/test";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

test("Vibe composer stays usable across panel widths and preserves drafts", async ({ page }) => {
  await installVibeProviderMock(page, route => route.fulfill({ status: 200, contentType: "text/event-stream", body: vibeEventStream("A response.") }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await expect(page.getByRole("complementary", { name: "Conversation sidebar" }).getByRole("button", { name: "New conversation" }).last()).toBeVisible();
  await page.getByRole("button", { name: "Explain this project" }).click();
  const input = page.getByLabel("Message Runium");
  await expect(input).toHaveValue(/Explain how this project/);
  await expect(page.locator(".rn-vibe-message")).toHaveCount(0);
  for (const width of [280, 320, 380, 480, 600, 760]) {
    await page.locator(".rn-vibe").evaluate((el, width) => (el as HTMLElement).style.setProperty("--vibe-chat-width", width + "px"), width);
    const geometry = await page.locator(".rn-vibe-composer").evaluate(el => {
      const root = el.getBoundingClientRect();
      return { overflow: el.scrollWidth - el.clientWidth, controls: [...el.querySelectorAll("button")].map(button => {
        const rect = button.getBoundingClientRect();
        return { left: rect.left >= root.left - 1, right: rect.right <= root.right + 1 };
      }) };
    });
    expect(geometry.overflow, String(width)).toBeLessThanOrEqual(1);
    expect(geometry.controls.every(control => control.left && control.right), String(width)).toBe(true);
  }
  await input.fill("First line");
  await input.press("Shift+Enter");
  await input.press("End");
  await input.press("x");
  await expect(input).toHaveValue("First line\nx");
  await page.reload();
  await expect(page.getByLabel("Message Runium")).toHaveValue("First line\nx");
  await expect(page.getByRole("heading", { name: "Connect an AI to get started" })).toBeVisible();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("button", { name: "Attach context" }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".rn-vibe-context-picker")).toHaveCount(0);
  await expect(page.locator(".rn-vibe-context-chips")).toHaveCount(0);
  await page.getByRole("button", { name: "Attach context" }).click();
  await page.getByRole("button", { name: /Attach active file/ }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("button", { name: /Remove index.html/ }).click();
  await expect(page.locator(".rn-vibe-context-chips")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 540 });
  await expect(page.getByLabel("Message Runium")).toBeVisible();
});

test("compact composer expands with multiline drafts and shrinks when cleared", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  const input = page.getByRole("textbox", { name: "Message Runium" });
  await expect(input).toBeVisible();
  const collapsed = (await input.boundingBox())!.height;
  await input.fill("First line\nSecond line\nThird line\nFourth line");
  await expect.poll(async () => (await input.boundingBox())!.height).toBeGreaterThan(collapsed);
  await input.fill("");
  await expect.poll(async () => (await input.boundingBox())!.height).toBeLessThanOrEqual(collapsed + 1);
});
