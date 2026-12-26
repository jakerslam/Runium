import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

for (const theme of ["light", "dark"] as const) {
  test(`audit populated Vibe workspace in ${theme} mode`, async ({ page }) => {
    await installVibeProviderMock(page, route => route.fulfill({
      contentType: "text/event-stream", body: vibeEventStream("## Review\n\nThe source is ready.\n\n| File | Status |\n| --- | --- |\n| index.html | Ready |"),
    }));
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
    await connectVibe(page);
    await page.getByRole("button", { name: "Close AI Connections" }).click();
    await page.getByRole("textbox", { name: "Message Runium" }).fill("Review the source");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByRole("table")).toBeVisible();
    const results = await new AxeBuilder({ page }).include(".rn-vibe").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });
}
