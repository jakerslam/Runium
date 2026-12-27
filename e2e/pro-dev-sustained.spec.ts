import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test("search results remain reachable below expanded controls in a short workbench", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Search", exact: true }).click();
  const panel = page.getByRole("region", { name: "Project Search" });
  await panel.getByRole("searchbox").fill("Counter");
  await panel.getByText("Search filters", { exact: true }).click();
  await panel.getByText("Replace", { exact: true }).click();
  const result = panel.getByRole("button", { name: /Line \d/ }).first();
  await result.scrollIntoViewIfNeeded();
  await result.click();
  await expect(page.getByRole("textbox", { name: "Code editor index.html" }).first()).toContainText("Counter");
});

test("sustained Pro Dev maintenance on Runium source", async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  const source = readFileSync("src/runtime/proWorkbenchNavigation.ts", "utf8");
  const errors: string[] = [];
  const timings: { operation: string; ms: number }[] = [];
  const heap: number[] = [];
  const workers = { started: 0, closed: 0 };
  page.on("pageerror", error => errors.push(error.message));
  page.on("worker", worker => {
    workers.started++;
    worker.on("close", () => { workers.closed++; });
  });
  const measure = async (operation: string, action: () => Promise<void>) => {
    const start = Date.now();
    await action();
    timings.push({ operation, ms: Date.now() - start });
    const memory = await page.evaluate(() => (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0);
    heap.push(memory);
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(source => {
    if (window.top !== window || localStorage.getItem("sustained-seed")) return;
    const files = [
      { id: "source", name: "src/navigation.ts", lang: "ts", content: source },
      { id: "consumer", name: "src/consumer.ts", lang: "ts", content: 'import { workbenchMatch } from "./navigation";\nexport const score = workbenchMatch("file", "fi");' },
      { id: "config", name: "tsconfig.json", lang: "json", content: '{"compilerOptions":{"moduleResolution":"bundler","module":"esnext"}}' },
      { id: "html", name: "index.html", lang: "html", content: "<html><body><h1>Maintenance</h1></body></html>" },
    ];
    localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify([{ id: "sustained", name: "Maintenance", files, packages: [] }]));
    localStorage.setItem("sustained-seed", "1");
  }, source);
  await page.goto("/#/studio/sustained");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  const rail = page.getByRole("toolbar", { name: "Workspace views" });
  const open = async (name: string) => {
    if (await page.evaluate(() => !!document.activeElement?.closest(".xterm"))) {
      await page.getByRole("button", { name: "Open file", exact: true }).click();
    } else {
      await page.keyboard.press("Control+p");
    }
    await page.getByRole("dialog", { name: "Open file" }).getByRole("searchbox").fill(name);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("textbox", { name: "Code editor " + name }).first()).toBeVisible();
  };
  for (let cycle = 0; cycle < 12; cycle++) {
    await measure("navigate", () => open("src/consumer.ts"));
    await measure("navigate source", () => open("src/navigation.ts"));
    await measure("search", async () => {
      await rail.getByRole("button", { name: "Search", exact: true }).click();
      await page.getByRole("searchbox", { name: "Search all project files" }).fill("workbenchMatch");
      await expect(page.getByRole("button", { name: /Line .*workbenchMatch/ }).first()).toBeVisible();
    });
    await measure("git inspection", async () => {
      await rail.getByRole("button", { name: "Git", exact: true }).click();
      await expect(page.getByRole("region", { name: "Local Git" })).toBeVisible();
    });
    await measure("task", async () => {
      await page.getByRole("button", { name: "Workflows", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Development workflows" });
      if (cycle === 0) {
        await dialog.getByRole("button", { name: "Edit configuration" }).click();
        await dialog.getByRole("textbox", { name: "runium.workflows.json" }).fill(JSON.stringify({ version: 1, workflows: { Validate: { steps: [{ type: "build" }, { type: "preview" }, { type: "preview-status" }] } } }));
        await dialog.getByRole("button", { name: "Save configuration" }).click();
      }
      await dialog.getByRole("button", { name: "Run workflow" }).click();
      await expect(dialog.locator("strong").filter({ hasText: "Validate · passed" })).toBeVisible({ timeout: 30000 });
      await dialog.getByRole("button", { name: "Close workflows" }).click();
    });
    await measure("edit", async () => {
      await open("src/consumer.ts");
      const editor = page.getByRole("textbox", { name: "Code editor src/consumer.ts" }).first();
      await editor.click();
      await page.keyboard.press("Control+End");
      await page.keyboard.insertText("\n// maintenance cycle " + cycle);
      await expect(editor).toContainText("maintenance cycle " + cycle);
      await page.keyboard.press("Control+s");
    });
    await measure("terminal", async () => {
      await rail.getByRole("button", { name: "Terminal", exact: true }).click();
      const input = page.locator(".xterm-helper-textarea").first();
      await input.click();
      await page.keyboard.insertText("pwd");
      await page.keyboard.press("Enter");
      await expect(page.locator(".xterm-rows").first()).toContainText("pwd");
    });
    await measure("preview", async () => { await open("index.html"); });
  }
  await measure("reviewed replacement", async () => {
    await rail.getByRole("button", { name: "Search", exact: true }).click();
    await page.getByRole("searchbox", { name: "Search all project files" }).fill("maintenance cycle");
    await page.getByText("Replace", { exact: true }).click();
    await page.getByRole("textbox", { name: "Replace with" }).fill("review cycle");
    await page.getByRole("button", { name: "Review replacements" }).click();
    await page.getByRole("button", { name: "Apply selected" }).click();
  });
  await measure("reviewed rename", async () => {
    await open("src/navigation.ts");
    const editor = page.getByRole("textbox", { name: "Code editor src/navigation.ts" }).first();
    await editor.locator(".cm-line").filter({ hasText: "export function workbenchMatch" }).click();
    await page.keyboard.press("Home");
    for (let i = 0; i < 18; i++) await page.keyboard.press("ArrowRight");
    await page.keyboard.press("F2");
    const prompt = page.getByRole("dialog");
    await prompt.getByRole("textbox", { name: "Value" }).fill("matchWorkbenchText");
    await prompt.getByRole("button", { name: "Save" }).click();
    const review = page.locator(".cp-change-review-panel");
    await expect(review).toContainText("Review TypeScript rename", { timeout: 30000 });
    await review.getByRole("button", { name: "src/consumer.ts" }).click();
    await review.getByRole("button", { name: "Apply file" }).click();
    await open("src/consumer.ts");
    await expect(page.getByRole("textbox", { name: "Code editor src/consumer.ts" }).first()).toContainText("matchWorkbenchText");
  });
  await page.reload();
  const pro = page.getByRole("button", { name: "Pro Dev", exact: true });
  if (await pro.getAttribute("aria-pressed") !== "true") await pro.click();
  await open("src/consumer.ts");
  await expect(page.getByRole("textbox", { name: "Code editor src/consumer.ts" }).first()).toContainText("review cycle 11");
  expect(errors).toEqual([]);
  await testInfo.attach("sustained-session.json", { body: JSON.stringify({ cycles: 12, timings, heapBytes: heap, workers, pageErrors: errors }, null, 2), contentType: "application/json" });
});
