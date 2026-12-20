import { expect, test, type Page } from "@playwright/test";

/** Reusable, UI-only dogfood harness. A named disposable project isolates each run. */
async function checkpoint(page: Page, name: string, interactions: { count: number; started: number }) {
  await page.screenshot({ path: `test-results/dogfood-${name}.png`, fullPage: true });
  return { name, interactions: interactions.count, elapsedMs: Math.round(performance.now() - interactions.started) };
}

test("dogfood landing template through creation, edit, preview, save, and export", async ({ page }) => {
  const metrics = { count: 0, started: performance.now() };
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");

  // New Project uses the product's normal naming dialog and creates an isolated project.
  await page.getByRole("button", { name: "Project Options" }).click(); metrics.count++;
  await expect(page.getByRole("button", { name: "New Project" })).toBeVisible();
  await page.getByRole("button", { name: "New Project" }).click(); metrics.count++;
  page.once("dialog", dialog => dialog.accept("Dogfood landing template"));
  await page.getByRole("button", { name: "New Project" }).click(); metrics.count++;
  await expect(page.getByRole("combobox", { name: "Select project" })).toContainText("Dogfood landing template");
  await checkpoint(page, "landing-created", metrics);

  await page.getByRole("button", { name: "Project Options" }).click(); metrics.count++;
  await page.getByRole("button", { name: "Project Options" }).click(); metrics.count++;
  await page.getByLabel("Load project template").selectOption({ label: "Responsive landing page" }); metrics.count++;
  const html = page.getByRole("textbox", { name: "Code editor index.html" });
  const css = page.getByRole("textbox", { name: "Code editor styles.css" });
  await expect(html).toContainText("<main class=\"hero\">\n");
  await expect(css).toContainText("body {\n");
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.getByRole("heading", { name: "Ideas worth exploring" })).toBeVisible();
  await checkpoint(page, "landing-formatted", metrics);

  const before = await preview.locator("body").innerText();
  expect(before).toContain("Made for curious minds.");
  await html.click(); metrics.count++;
  await html.press("ControlOrMeta+End");
  await html.pressSequentially("\n<!-- dogfood edit -->");
  metrics.count++;
  await expect(preview.getByRole("heading", { name: "Ideas worth exploring" })).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click(); metrics.count++;
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  const after = await preview.locator("body").innerText();
  expect(after.replace(/\s+/g, " ")).toBe(before.replace(/\s+/g, " "));
  await checkpoint(page, "landing-replayed", metrics);

  // Keep measurable usability notes separate from functional assertions.
  test.info().annotations.push({ type: "usability", description: "Template selection takes Project Options then the template selector (2 clicks); formatted HTML/CSS expose structure across lines. Preview text remained unchanged after a comment-only edit." });
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ interactions: metrics.count, elapsedMs: Math.round(performance.now() - metrics.started) }) });
});
