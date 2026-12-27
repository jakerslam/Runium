import { expect, test } from "@playwright/test";

test("last edit returns to the edited file and pinned tabs survive reload", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "Code editor index.html" });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText("<!-- location marker -->");
  await page.keyboard.press("ControlOrMeta+p");
  await page.getByRole("dialog", { name: "Open file" }).getByRole("searchbox").fill("styles.css");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Code editor styles.css" })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+Shift+p");
  await page.getByRole("dialog", { name: "Command palette" }).getByRole("searchbox").fill("Last Edit Location");
  await page.keyboard.press("Enter");
  await expect(editor).toBeVisible();
  const tab = page.locator('button.cp-tab[aria-label="index.html"]');
  await tab.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Pin tab" }).click();
  await expect(tab.locator('[aria-label="Pinned"]')).toBeVisible();
  await expect(page.getByText("Saved locally", { exact: true })).toHaveCount(0);
  await page.waitForTimeout(1500);
  await page.reload();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toContainText("location marker");
  await tab.click({ button: "right" });
  await expect(page.getByRole("menuitem", { name: "Unpin tab" })).toBeVisible();
});

test("cross-file definition locations can be revisited in both directions", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    if (window.top !== window || localStorage.getItem("symbol-fixture")) return;
    const files = [
      { id: "main", name: "src/main.ts", lang: "ts", content: 'import { answer } from "./answer";\nconst result = answer();' },
      { id: "answer", name: "src/answer.ts", lang: "ts", content: "export function answer() { return 42; }" },
      { id: "config", name: "tsconfig.json", lang: "json", content: '{"compilerOptions":{"moduleResolution":"bundler","module":"esnext"}}' },
    ];
    localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify([{ id: "symbols", name: "Symbols", files, packages: [] }]));
    localStorage.setItem("symbol-fixture", "1");
  });
  await page.goto("/#/studio/symbols");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.keyboard.press("ControlOrMeta+p");
  await page.getByRole("dialog", { name: "Open file" }).getByRole("searchbox").fill("src/main.ts");
  await page.keyboard.press("Enter");
  const main = page.getByRole("textbox", { name: "Code editor src/main.ts" });
  await main.click();
  await page.keyboard.press("ControlOrMeta+End");
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("F12");
  await expect(page.getByRole("textbox", { name: "Code editor src/answer.ts" })).toBeVisible({ timeout: 30000 });
  const command = async (name: string) => {
    await page.keyboard.press("ControlOrMeta+Shift+p");
    await page.getByRole("dialog", { name: "Command palette" }).getByRole("searchbox").fill(name);
    await page.keyboard.press("Enter");
  };
  await command("Previous Symbol Location");
  await expect(main).toBeVisible();
  await command("Next Symbol Location");
  await expect(page.getByRole("textbox", { name: "Code editor src/answer.ts" })).toBeVisible();
});
