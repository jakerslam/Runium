import { test, expect, type Page } from "@playwright/test";

async function seed(page: Page) {
  await page.addInitScript(() => {
    if (window.top !== window) return;
    if (localStorage.getItem("simple-fileview-seeded")) return;
    const files = [
      { id: "index", name: "index.html", lang: "html", content: '<div id="app">Preview stays here</div>' },
      { id: "a", name: "src/alpha.ts", lang: "js", content: "export const alpha = 1;" },
      { id: "b", name: "src/beta.ts", lang: "js", content: "export const beta = 2;" },
      { id: "c", name: "src/gamma.ts", lang: "js", content: "export const gamma = 3;" },
    ];
    localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify([{ id: "simple-fixture", name: "FileView fixture", files, packages: [] }]));
    localStorage.setItem("simple-fileview-seeded", "1");
  });
}

test("shared FileView opens arbitrary files and restores panel assignments", async ({ page }) => {
  await seed(page);
  await page.goto("/#/studio/simple-fixture");
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await page.getByRole("button", { name: "Files", exact: true }).click();
  await expect(page.getByText("alpha.ts", { exact: true }).first()).toBeVisible();
  await page.getByText("alpha.ts", { exact: true }).first().click();
  await page.getByText("beta.ts", { exact: true }).first().click();
  await page.getByText("gamma.ts", { exact: true }).first().click();
  await expect(page.locator("[data-simple-panel-id]")).toHaveCount(4);
  await page.getByRole("button", { name: "Select file for panel 4" }).click();
  await expect(page.getByRole("menu", { name: "Recent files" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.locator("[data-simple-panel-id]")).toHaveCount(4);
  await expect(page.getByRole("button", { name: "Files", exact: true })).toHaveAttribute("aria-expanded", "true");
});

test("many same-language panels remain usable and file changes survive view switches", async ({ page }) => {
  await page.addInitScript(() => {
    if (window.top !== window || localStorage.getItem("many-seeded")) return;
    const files = Array.from({ length: 8 }, (_, i) => ({
      id: "ts-" + i, name: "src/module" + i + ".ts", lang: "js", content: "export const value" + i + " = " + i + ";",
    }));
    localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify([{ id: "many", name: "Many modules", files, packages: [] }]));
    localStorage.setItem("many-seeded", "1");
  });
  await page.goto("/#/studio/many");
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await page.getByRole("button", { name: "Files", exact: true }).click();
  for (let i = 0; i < 8; i++) {
    await page.getByText("module" + i + ".ts", { exact: true }).first().click();
    const panels = await page.locator("[data-simple-panel-id]").count();
    expect(panels).toBeGreaterThanOrEqual(i + 1);
  }
  await expect(page.locator("[data-simple-panel-id]")).toHaveCount(8);
  await page.getByRole("textbox", { name: "Code editor src/module7.ts" }).fill("export const changed = 42;");
  await page.getByRole("button", { name: "Close src/module7.ts" }).click();
  await expect(page.locator("[data-simple-panel-id]")).toHaveCount(7);
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await expect(page.locator("[data-simple-panel-id]")).toHaveCount(7);
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible({ timeout: 15_000 });
  await page.reload();
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await expect(page.locator("[data-simple-panel-id]")).toHaveCount(7);
  const files = page.getByRole("button", { name: "Files", exact: true });
  if (await files.getAttribute("aria-expanded") !== "true") await files.click();
  await page.getByRole("button", { name: "module7.ts", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor src/module7.ts" })).toContainText("changed");
});

test("opening another HTML file does not change the preview entry", async ({ page }) => {
  await page.addInitScript(() => {
    if (window.top !== window || localStorage.getItem("entry-seeded")) return;
    const files = [
      { id: "index", name: "index.html", lang: "html", content: "<h1>Primary application</h1>" },
      { id: "other", name: "other.html", lang: "html", content: "<h1>Other document</h1>" },
    ];
    localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify([{ id: "entry", name: "Entry fixture", files, packages: [] }]));
    localStorage.setItem("entry-seeded", "1");
  });
  await page.goto("/#/studio/entry");
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.getByText("Primary application")).toBeVisible();
  await page.getByRole("button", { name: "Files", exact: true }).click();
  await page.getByText("other.html", { exact: true }).first().click();
  await expect(preview.getByText("Primary application")).toBeVisible();
  await expect(preview.getByText("Other document")).toHaveCount(0);
});
