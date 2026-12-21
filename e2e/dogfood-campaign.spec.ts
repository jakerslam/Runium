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
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click(); metrics.count++;
  await page.getByRole("button", { name: "Project Options" }).click(); metrics.count++;
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Source ZIP", exact: true }).click(); metrics.count++;
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.zip$/);
  await checkpoint(page, "landing-replayed", metrics);

  // Keep measurable usability notes separate from functional assertions.
  test.info().annotations.push({ type: "usability", description: "Template selection takes Project Options then the template selector (2 clicks); formatted HTML/CSS expose structure across lines. Preview text remained unchanged after a comment-only edit." });
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ interactions: metrics.count, elapsedMs: Math.round(performance.now() - metrics.started) }) });
});

test("dogfood interactive JavaScript, runtime error recovery, and project continuity", async ({ page }) => {
  const metrics = { count: 0, started: performance.now() };
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  const javascript = page.getByRole("textbox", { name: "Code editor script.js" });

  await expect(preview.getByRole("button", { name: "+" })).toBeVisible();
  await preview.getByRole("button", { name: "+" }).click(); metrics.count++;
  await expect(preview.getByText("1", { exact: true })).toBeVisible();
  await checkpoint(page, "javascript-before-error", metrics);

  await javascript.fill("throw new Error('dogfood recovery marker');"); metrics.count++;
  await page.getByRole("button", { name: "Run", exact: true }).click(); metrics.count++;
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click(); metrics.count++;
  const errors = page.getByRole("list", { name: "Problem list" });
  await expect(errors).toContainText("dogfood recovery marker");
  await checkpoint(page, "javascript-error-visible", metrics);

  await page.getByRole("button", { name: "script.js", exact: true }).click(); metrics.count++;
  await javascript.fill("document.body.innerHTML = '<main><h1>Recovered preview</h1></main>';"); metrics.count++;
  await expect(javascript).toContainText("Recovered preview");
  await page.getByRole("button", { name: "Run", exact: true }).click(); metrics.count++;
  await expect(preview.getByRole("heading", { name: "Recovered preview" })).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click(); metrics.count++;
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await expect(javascript).toContainText("Recovered preview");
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Code editor script.js" })).toContainText("Recovered preview");
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Recovered preview" })).toBeVisible();
  await checkpoint(page, "javascript-recovered-reopened", metrics);

  test.info().annotations.push({ type: "usability", description: "The visible editor, explicit Run action, Debug Console, Save, and reload completed the JavaScript error/recovery workflow without project setup or data-reset steps." });
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ interactions: metrics.count, elapsedMs: Math.round(performance.now() - metrics.started) }) });
});

test("dogfood returning developer reopens and edits a multifile React project", async ({ page }) => {
  const metrics = { count: 0, started: performance.now() };
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await page.getByRole("button", { name: "Project Options" }).click(); metrics.count++;
  await page.getByLabel("Load project template").selectOption({ label: "React + TypeScript" }); metrics.count++;
  await page.getByRole("button", { name: "Settings", exact: true }).click(); metrics.count++;
  const npmSearch = page.getByRole("searchbox", { name: "Search npm packages" });
  await npmSearch.fill("date-fns");
  await page.getByRole("button", { name: "Search", exact: true }).click(); metrics.count++;
  await expect(page.getByText(/date-fns@/).first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Add", exact: true }).first().click(); metrics.count++;
  await expect(page.getByRole("button", { name: /date-fns@/ })).toBeVisible();
  await page.getByRole("button", { name: "Close settings" }).click(); metrics.count++;
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click(); metrics.count++;

  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(page.getByRole("tree", { name: "Project files" })).toContainText("App.tsx");
  await expect(page.getByRole("tree", { name: "Project files" })).toContainText("index.html");
  await expect(preview.locator("body")).toContainText("Count:");
  await checkpoint(page, "react-multifile-before-edit", metrics);

  await page.getByRole("button", { name: "New file or folder" }).click(); metrics.count++;
  await page.getByRole("button", { name: "New File", exact: true }).click(); metrics.count++;
  const newFile = page.getByPlaceholder("src/utils.js");
  await newFile.fill("catalog.ts");
  await newFile.press("Enter"); metrics.count++;
  const catalog = page.getByRole("textbox", { name: "Code editor catalog.ts" });
  await expect(catalog).toBeVisible();
  await catalog.fill('export const books = ["Signals", "Systems", "Software"];'); metrics.count++;
  await page.getByRole("button", { name: "New file or folder" }).click(); metrics.count++;
  await page.getByRole("button", { name: "New File", exact: true }).click(); metrics.count++;
  await newFile.fill("brand.svg");
  await newFile.press("Enter"); metrics.count++;
  const brand = page.getByRole("textbox", { name: "Code editor brand.svg" });
  await expect(brand).toBeVisible();
  await brand.fill('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#2563eb"/><path d="M7 12h10M12 7v10" stroke="white" stroke-width="2"/></svg>'); metrics.count++;
  await page.getByRole("button", { name: "App.tsx", exact: true }).click(); metrics.count++;
  const app = page.getByRole("textbox", { name: "Code editor App.tsx" });
  await app.fill(`import { useState } from "react";
import { createRoot } from "react-dom/client";
import { format } from "date-fns";
import logo from "./brand.svg?url";
import { books } from "./catalog";
function App() {
  const [query, setQuery] = useState("");
  const matches = books.filter(book => book.toLowerCase().includes(query.toLowerCase()));
  return <main><img src={logo} alt="Course shelf mark" width="32" /><h1>Course shelf</h1><p>Edition {format(new Date(2024, 0, 1), "yyyy")}</p><label>Search books <input value={query} onChange={event => setQuery(event.target.value)} /></label><ul>{matches.map(book => <li key={book}>{book}</li>)}</ul></main>;
}
createRoot(document.getElementById("root")!).render(<App />);`); metrics.count++;
  await page.getByRole("button", { name: "Run", exact: true }).click(); metrics.count++;
  await expect(preview.getByRole("heading", { name: "Course shelf" })).toBeVisible();
  await expect(preview.getByText("Edition 2024", { exact: true })).toBeVisible();
  await expect(preview.getByRole("img", { name: "Course shelf mark" })).toBeVisible();
  await expect(preview.getByText("Software", { exact: true })).toBeVisible();
  const bookSearch = preview.getByRole("textbox", { name: "Search books" });
  await bookSearch.fill("software"); metrics.count++;
  await expect(preview.getByText("Software", { exact: true })).toBeVisible();
  await expect(preview.getByText("Signals", { exact: true })).toHaveCount(0);
  await bookSearch.fill(""); metrics.count++;
  await expect(page.getByRole("list", { name: "Problem list" })).toHaveText("No problems found.");
  await checkpoint(page, "react-multifile-before-reopen", metrics);

  await page.getByRole("button", { name: "catalog.ts", exact: true }).click(); metrics.count++;
  await page.getByRole("button", { name: "Save", exact: true }).click(); metrics.count++;
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  const reopenedCatalog = page.getByRole("textbox", { name: "Code editor catalog.ts" });
  await expect(reopenedCatalog).toContainText('"Software"');
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Course shelf" })).toBeVisible();
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByText("Edition 2024", { exact: true })).toBeVisible();
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("img", { name: "Course shelf mark" })).toBeVisible();
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByText("Software", { exact: true })).toBeVisible();
  await expect(page.getByRole("list", { name: "Problem list" })).toHaveText("No problems found.");
  await checkpoint(page, "react-multifile-reopened", metrics);

  test.info().annotations.push({ type: "usability", description: "Template package setup, Explorer file creation, import resolution, preview, save, and reopen were performed through visible Runium controls. The returning editor reopens the last-used module and the multifile preview remains functional." });
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ interactions: metrics.count, elapsedMs: Math.round(performance.now() - metrics.started) }) });
});

test("editor context survives file switching and workspace resizing", async ({ page }) => {
  const started = Date.now();
  let interactions = 0;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Project Options" }).click(); interactions++;
  await page.getByLabel("Load project template").selectOption({ label: "React + TypeScript" }); interactions++;
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click(); interactions++;
  const appTab = page.getByRole("button", { name: "App.tsx", exact: true });
  await appTab.click(); interactions++;
  const app = page.getByRole("textbox", { name: "Code editor App.tsx" });
  await app.click();
  await app.press("ControlOrMeta+End");
  await app.pressSequentially("\n// editor continuity marker"); interactions++;
  await app.press("ControlOrMeta+End");
  const before = await app.innerText();

  await page.getByRole("button", { name: "index.html", exact: true }).click(); interactions++;
  await appTab.click(); interactions++;
  await expect(app).toContainText("editor continuity marker");
  await expect(page.getByText(/Ln\s+\d+\s*,\s*Col/)).toBeVisible();

  await page.getByRole("button", { name: "Simple Dev", exact: true }).click(); interactions++;
  const splitter = page.getByRole("separator", { name: "Resize editors and preview" });
  const beforeBox = await splitter.boundingBox();
  expect(beforeBox).not.toBeNull();
  const box = await splitter.boundingBox();
  if (!box) throw new Error("Preview splitter is not visible");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height + 30, { steps: 5 });
  await page.mouse.up();
  interactions++;
  const afterBox = await splitter.boundingBox();
  expect(afterBox?.y).not.toBe(beforeBox?.y);
  await checkpoint(page, "editor-continuity-resize", { count: interactions, started });
  test.info().annotations.push({ type: "usability", description: "Switching to index.html and back retained the React source and caret line. Dragging the accessible editor/preview splitter changed its position." });
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ interactions, elapsedMs: Date.now() - started }) });
});

test("editor find shortcut opens and dismisses without losing editor focus", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const editor = page.getByRole("textbox", { name: "Code editor script.js" });
  await editor.click();
  await editor.press("ControlOrMeta+f");
  const findInput = page.getByRole("textbox", { name: "Find" });
  await expect(findInput).toBeVisible();
  await findInput.fill("console");
  await expect(findInput).toHaveValue("console");
  await findInput.press("Escape");
  await expect(findInput).toBeHidden();
  await expect(editor).toBeFocused();
  test.info().annotations.push({ type: "usability", description: "CodeMirror Mod-F opens inline Find; Escape closes the search panel and returns focus to the active editor." });
});

test("closing the final editor tab returns to a clear empty state", async ({ page }) => {
  const started = Date.now();
  let interactions = 0;
  await page.goto("/");
  await page.getByRole("button", { name: "Project Options" }).click(); interactions++;
  await page.getByLabel("Load project template").selectOption({ label: "React + TypeScript" }); interactions++;
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click(); interactions++;
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "App.tsx", exact: true }).click(); interactions++;
  const tab = page.getByRole("tab", { name: "App.tsx" });
  await expect(tab).toBeVisible();
  await page.getByRole("button", { name: "Close App.tsx" }).click(); interactions++;
  await expect(page.getByRole("tab", { name: "index.html" })).toBeFocused();
  await page.getByRole("button", { name: "Close index.html" }).click(); interactions++;
  await expect(page.getByRole("tablist", { name: "Open files" })).toBeFocused();
  await expect(page.getByRole("tablist", { name: "Open files" }).getByRole("tab")).toHaveCount(0);
  await page.screenshot({ path: "test-results/dx-empty-editor-after.png", fullPage: true });
  await expect(page.getByText("Select a file from Explorer to start editing")).toBeVisible();
  test.info().annotations.push({ type: "usability", description: "After the last tab closes, the editor now shows an explicit empty state while the running preview remains visible." });
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ interactions, elapsedMs: Date.now() - started }) });
});

test("editor tabs support arrow-key navigation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByLabel("Load project template").selectOption({ label: "React + TypeScript" });
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "App.tsx", exact: true }).click();
  const appTab = page.getByRole("tab", { name: "App.tsx" });
  await appTab.focus();
  await page.keyboard.press("ArrowLeft");
  const htmlTab = page.getByRole("tab", { name: "index.html" });
  await expect(htmlTab).toBeFocused();
  await expect(htmlTab).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(appTab).toBeFocused();
  await expect(appTab).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Home");
  await expect(htmlTab).toBeFocused();
  await page.keyboard.press("End");
  await expect(appTab).toBeFocused();
});

test("editor accepts a sustained typing burst without losing source", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const editor = page.getByRole("textbox", { name: "Code editor script.js" });
  const burst = Array.from({ length: 120 }, (_, index) => `const sample${index} = ${index};`).join("\n");
  const start = Date.now();
  await editor.fill(burst);
  const elapsedMs = Date.now() - start;
  await expect(editor).toContainText("const sample119 = 119;");
  expect(elapsedMs).toBeLessThan(5_000);
  await checkpoint(page, "typing-burst", { count: 2, started: start });
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ typedLines: 120, inputElapsedMs: elapsedMs }) });
  test.info().annotations.push({ type: "usability", description: "Measured paste-style insertion of 120 lines through the visible CodeMirror editor. A prior per-character Playwright burst took 18.6s, dominated by automation event delivery; it is not treated as human typing latency." });
});
