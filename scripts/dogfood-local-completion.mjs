import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";

const context = await chromium.launchPersistentContext(process.env.RUNIUM_BENCH_PROFILE || "/tmp/runium-local-completion-benchmark-profile", { headless: true });
const page = await context.newPage();
const errors = [];
page.on("pageerror", error => errors.push(error.message));
page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
const results = [];
const model = process.env.RUNIUM_DOGFOOD_MODEL === "smol" ? "smol" : "starcoder";
async function project(submenu, action, name) {
  await page.getByRole("button", { name: "Project Options" }).click();
  const section = page.locator(".rn-project-submenu").filter({ hasText: submenu });
  await section.locator("summary").click();
  if (submenu === "Templates") {
    await section.getByRole("combobox", { name: "Create from template" }).click();
    await page.getByRole("option").filter({ hasText: action }).first().click();
  } else await section.getByRole("button", { name: action, exact: true }).click();
  if (name) {
    const dialog = page.getByRole("dialog", { name: "Enter a value" });
    await dialog.getByRole("textbox", { name: "Value" }).fill(name);
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
  }
}
async function task(name, source, expected, accept) {
  const advanced = page.getByRole("button", { name: "Advanced Dev", exact: true });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  const tree = page.getByRole("tree", { name: "Project files" });
  if (!await tree.isVisible()) await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }).click({ force: true });
  console.log("Files", await page.getByRole("tree", { name: "Project files" }).allTextContents());
  const file = page.getByRole("tree", { name: "Project files" }).getByRole("button", { name, exact: true });
  await file.click();
  const editor = page.getByRole("textbox", { name: `Code editor ${name}` });
  await editor.fill(source);
  await editor.press("ControlOrMeta+End");
  const started = Date.now();
  await editor.press(process.platform === "darwin" ? "Meta+Alt+Space" : "Control+Alt+Space");
  const ghost = page.locator(".cm-local-ghost");
  try {
    await ghost.waitFor({ timeout: 12000 });
    const suggestion = await ghost.textContent();
    await editor.press(accept ? "Tab" : "Escape");
    results.push({ name, expected, suggestion, elapsedMs: Date.now() - started, accepted: accept,
      correctionNeeded: suggestion?.trim() !== expected.trim(), insertedCharacters: accept ? suggestion?.length : 0 });
  } catch {
    results.push({ name, expected, suggestion: null, accepted: false, elapsedMs: Date.now() - started });
  }
}
try {
  await page.goto(process.env.RUNIUM_DOGFOOD_URL || "http://127.0.0.1:5213");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("region", { name: "Project options" }).getByRole("button", { name: "Project settings" }).click();
  const settings = page.getByRole("region", { name: "Project Settings" });
  const selector = settings.getByRole("combobox", { name: "Model" });
  if (await selector.inputValue() !== model) {
    const disable = settings.getByRole("button", { name: "Disable local completion" });
    if (await disable.count()) await disable.click();
    await selector.selectOption(model);
  }
  const enable = settings.getByRole("button", { name: /Enable cached model|Download and enable/ });
  if (await enable.count()) await enable.click();
  await settings.getByRole("button", { name: "Disable local completion" }).waitFor({ timeout: 180000 });
  await page.getByRole("dialog", { name: "Project Settings" }).getByRole("button", { name: "Close settings" }).click();
  await project("Templates", "Vanilla HTML starter");
  await task("script.js", "function total(items) {\n  return items.reduce((sum, item) => ", "sum + item.price", true);
  await task("style.css", ".card {\n  display: ", "grid;", false);
  await project("Templates", "React + TypeScript");
  await task("App.tsx", "type Props = { title: string };\nexport function Card({ title }: Props) {\n  return ", "<h1>{title}</h1>;", false);
  await project("Templates", "Python project");
  await page.waitForTimeout(300);
  const tree = page.getByRole("tree", { name: "Project files" });
  if (!await tree.isVisible()) await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }).click({ force: true });
  await task("main.py", "def greet(name):\n    return ", "f\"Hello, {name}\"", true);
  await project("Templates", "Vanilla HTML starter");
  await task("script.js", "const button = document.querySelector('button');\nbutton.addEventListener('click', (event) => {\n  ", "event.preventDefault();", false);
} finally {
  const report = { model, results, errors };
  console.log(JSON.stringify(report, null, 2));
  await writeFile(`benchmarks/local-completion/results/editor-dogfood-${model}.json`, JSON.stringify(report, null, 2));
  await context.close();
}
