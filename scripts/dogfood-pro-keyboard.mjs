// Replay a keyboard-led maintenance task and time actual diagnostic results.
import { chromium, expect } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";

const [base, output] = process.argv.slice(2);
if (!base || !output) throw new Error("Provide application URL and output JSON path.");
const source = readFileSync("src/runtime/proWorkbenchNavigation.ts", "utf8");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", error => errors.push(error.message));
const samples = [];
try {
  await page.addInitScript(source => {
    if (window.top !== window || localStorage.getItem("keyboard-dogfood")) return;
    const files = [
      { id: "source", name: "src/navigation.ts", lang: "ts", content: source },
      { id: "consumer", name: "src/consumer.ts", lang: "ts", content: 'import { workbenchMatch } from "./navigation";\nexport const score = workbenchMatch("file", "fi");' },
    ];
    localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify([{ id: "keyboard", name: "Keyboard maintenance", files, packages: [] }]));
    localStorage.setItem("keyboard-dogfood", "1");
  }, source);
  const url = new URL(base);
  url.hash = "/studio/keyboard";
  await page.goto(url.href);
  const pro = page.getByRole("button", { name: "Pro Dev", exact: true });
  await pro.focus();
  await page.keyboard.press("Enter");
  const open = async name => {
    await page.keyboard.press("Control+p");
    await expect(page.getByRole("dialog", { name: "Open file" }).getByRole("searchbox")).toBeFocused();
    await page.keyboard.type(name);
    await page.keyboard.press("Enter");
    const editor = page.getByRole("textbox", { name: "Code editor " + name }).first();
    await expect(editor).toBeFocused();
    return editor;
  };
  await open("src/consumer.ts");
  const editor = await open("src/navigation.ts");
  await page.keyboard.press("Control+End");
  for (let cycle = 0; cycle < 6; cycle++) {
    const start = performance.now();
    const insertion = `\nconst diagnosticSample${cycle}: number = "wrong";`;
    await page.keyboard.insertText(insertion);
    const problem = page.getByRole("region", { name: "Problems" }).getByRole("listitem").filter({ hasText: /TypeScript 2322/ });
    await expect(problem.first()).toBeVisible({ timeout: 30000 });
    samples.push(Math.round((performance.now() - start) * 10) / 10);
    await expect(page.locator(".cm-lintRange-error").first()).toBeAttached();
    for (let i = 0; i < insertion.length; i++) await page.keyboard.press("Shift+ArrowLeft");
    await page.keyboard.press("Backspace");
    await expect(problem).toHaveCount(0, { timeout: 30000 });
    await page.keyboard.press("Control+End");
  }
  await page.keyboard.press("Control+End");
  await page.keyboard.insertText("\n// keyboard maintenance verified");
  await page.keyboard.press("Control+s");
  await page.waitForTimeout(1200);
  await page.reload();
  if (await pro.getAttribute("aria-pressed") !== "true") {
    await pro.focus();
    await page.keyboard.press("Enter");
  }
  const restored = await open("src/navigation.ts");
  await page.keyboard.press("Control+End");
  await expect(restored).toContainText("keyboard maintenance verified");
  if (errors.length) throw new Error(errors.join("; "));
  const sorted = [...samples].sort((a, b) => a - b);
  writeFileSync(output, JSON.stringify({
    base, cycles: samples.length, diagnosticLatencyMs: { cold: samples[0], warm: samples.slice(1), median: sorted[Math.floor(sorted.length / 2)], p95: sorted.at(-1), worst: sorted.at(-1) },
    pointerActionsAfterViewEntry: 0, operations: ["Quick Open", "edit", "inspect inline and Problems diagnostics", "remove sample", "save", "reload"], errors,
  }, null, 2) + "\n");
} finally {
  await browser.close();
}
