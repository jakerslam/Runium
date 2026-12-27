import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test("review a cross-file rename on real Runium source", async ({ page }) => {
  const source = readFileSync("src/runtime/proWorkbenchNavigation.ts", "utf8");
  await page.addInitScript(source => {
    if (window.top !== window || sessionStorage.getItem("refactor-seeded")) return;
    const files = [
      { id: "source", name: "src/navigation.ts", lang: "ts", content: source },
      { id: "consumer", name: "src/consumer.ts", lang: "ts", content: 'import { workbenchMatch } from "./navigation";\nexport const score = workbenchMatch("file", "fi");' },
      { id: "config", name: "tsconfig.json", lang: "json", content: '{"compilerOptions":{"moduleResolution":"bundler","module":"esnext"}}' },
    ];
    localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify([{ id: "refactor", name: "Refactor review", files, packages: [] }]));
    sessionStorage.setItem("refactor-seeded", "1");
  }, source);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/studio/refactor");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.keyboard.press("Control+p");
  await page.getByRole("dialog", { name: "Open file" }).getByRole("searchbox").fill("src/navigation.ts");
  await page.keyboard.press("Enter");
  const editor = page.getByRole("textbox", { name: "Code editor src/navigation.ts" });
  await editor.locator(".cm-line").filter({ hasText: "export function workbenchMatch" }).click();
  await page.keyboard.press("Home");
  for (let i = 0; i < 18; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("F2");
  const prompt = page.getByRole("dialog");
  await prompt.getByRole("textbox", { name: "Value" }).fill("matchWorkbenchText");
  await prompt.getByRole("button", { name: "Save" }).click();
  const review = page.getByRole("region", { name: "Change Review" });
  await expect(review).toContainText("Review TypeScript rename", { timeout: 30000 });
  await expect(review.getByRole("button", { name: "src/consumer.ts" })).toBeVisible();
  await review.getByRole("button", { name: "src/consumer.ts" }).click();
  await expect(review).toContainText("matchWorkbenchText");
  await review.getByRole("button", { name: "Apply file" }).click();
  await page.keyboard.press("Control+p");
  await page.getByRole("dialog", { name: "Open file" }).getByRole("searchbox").fill("src/consumer.ts");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Code editor src/consumer.ts" })).toContainText("matchWorkbenchText");
});
