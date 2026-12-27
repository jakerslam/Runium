import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test("valid TypeScript predicates do not produce parser errors and invalid source still reports errors", async ({ page }) => {
  const source = "const values = [1].filter((entry): entry is number => entry > 0);\n" + readFileSync("src/runtime/proWorkbenchNavigation.ts", "utf8");
  await page.addInitScript(source => {
    if (window.top !== window || localStorage.getItem("ts-diagnostic-seed")) return;
    localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify([{
      id: "ts-diagnostics", name: "TypeScript diagnostics", packages: [],
      files: [{ id: "source", name: "src/navigation.ts", lang: "ts", content: source }],
    }]));
    localStorage.setItem("ts-diagnostic-seed", "1");
  }, source);
  await page.goto("/#/studio/ts-diagnostics");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.keyboard.press("Control+p");
  await page.getByRole("dialog", { name: "Open file" }).getByRole("searchbox").fill("src/navigation.ts");
  await page.keyboard.press("Enter");
  const editor = page.getByRole("textbox", { name: "Code editor src/navigation.ts" }).first();
  await expect(editor).toContainText("entry is number");
  const problems = page.getByRole("region", { name: "Problems" });
  const syntax = problems.getByRole("listitem").filter({ hasText: "Unable to parse this syntax here." });
  await page.waitForTimeout(2500);
  await expect(syntax).toHaveCount(0);
  await editor.fill("const broken: = ;\n");
  await expect(problems.getByRole("listitem").filter({ hasText: /TypeScript \d+/ }).first()).toBeVisible({ timeout: 30000 });
  await expect(page.locator(".cm-lintRange-error, .cm-lintPoint-error").first()).toBeAttached({ timeout: 5000 });
  await editor.fill("const repaired: number = 1;\n");
  await expect(problems.getByRole("listitem").filter({ hasText: /TypeScript \d+/ })).toHaveCount(0, { timeout: 30000 });
  await expect(page.locator(".cm-lintRange-error")).toHaveCount(0, { timeout: 30000 });
});
