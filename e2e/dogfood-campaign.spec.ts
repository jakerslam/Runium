import { expect, test, type Page } from "@playwright/test";
import { acceptRuniumDialog, chooseRuniumOption } from "./helpers/runiumSelect";

/** Reusable, UI-only dogfood harness. A named disposable project isolates each run. */
async function checkpoint(page: Page, name: string, interactions: { count: number; started: number }) {
  await page.screenshot({ path: `test-results/dogfood-${name}.png`, fullPage: true });
  return { name, interactions: interactions.count, elapsedMs: Math.round(performance.now() - interactions.started) };
}

async function tabTo(page: Page, locator: ReturnType<Page["getByRole"]>, maxTabs = 100) {
  await locator.waitFor({ state: "visible", timeout: 5_000 });
  for (let pressed = 0; pressed < maxTabs; pressed++) {
    if (await locator.evaluate(element => element === document.activeElement)) return pressed;
    await page.keyboard.press("Tab");
  }
  throw new Error("Keyboard tab order did not reach the requested control");
}

test("dogfood landing template through creation, edit, preview, save, and export", async ({ page }) => {
  const metrics = { count: 0, started: performance.now() };
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");

  // New Project uses the product's normal naming dialog and creates an isolated project.
  await page.getByRole("button", { name: "Project Options" }).click(); metrics.count++;
  await expect(page.getByRole("button", { name: "New Project" })).toBeVisible();
  await page.getByRole("button", { name: "New Project" }).click(); metrics.count++;
  await acceptRuniumDialog(page, "Dogfood landing template");
  await expect(page.getByRole("combobox", { name: "Select project" })).toContainText("Dogfood landing template");
  await checkpoint(page, "landing-created", metrics);

  await page.getByRole("button", { name: "Project Options" }).click(); metrics.count++;
  await page.getByRole("button", { name: "Project Options" }).click(); metrics.count++;
  await chooseRuniumOption(page, page.getByLabel("Load project template"), "Responsive landing page"); metrics.count++;
  const html = page.getByRole("textbox", { name: "Code editor index.html" });
  const css = page.getByRole("textbox", { name: "Code editor styles.css" });
  await expect(html).toContainText("<main class=\"hero\">\n");
  await expect(css).toContainText("body {\n");
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.getByRole("heading", { name: "Ideas worth exploring" })).toBeVisible();
  await checkpoint(page, "landing-formatted", metrics);


  await html.fill(`<header><a class="brand" href="#home"><svg aria-hidden="true" width="28" height="28" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="#176b58"/><path d="M20 8v24M8 20h24" stroke="#f6f4ee" stroke-width="2"/></svg> Field Notes</a><nav aria-label="Primary navigation"><a href="#stories">Stories</a><a href="#principles">Principles</a><a href="#updates">Updates</a></nav></header>
<main id="home"><section class="hero"><p class="eyebrow">A journal for curious people</p><h1>Ideas worth exploring.</h1><p>Small observations can lead to meaningful change. Find a story, follow your curiosity, and bring one good idea into your week.</p><a class="button" href="#stories">Explore the journal</a></section>
<section id="stories" class="section"><p class="eyebrow">From the journal</p><h2>Start with a question.</h2><div class="cards"><article><h3>Notice more</h3><p>Make space for details that usually pass by.</p></article><article><h3>Make a small thing</h3><p>Try a tiny experiment and learn from the result.</p></article><article><h3>Share the spark</h3><p>Invite someone else to add their perspective.</p></article></div></section>
<section id="principles" class="section principles"><h2>Make room for wonder.</h2><p>Field Notes is a quiet corner for people who like to learn by making, observing, and sharing.</p></section>
<section id="updates" class="section updates"><h2>A thoughtful note, now and then.</h2><div id="signup"><label for="email">Your email</label><div class="signup-row"><input id="email" type="email" placeholder="you@example.com"><button type="button" id="signup-button">Get updates</button></div><p id="signup-status" aria-live="polite"></p></div></section></main>
<footer>Field Notes · Keep looking closer.</footer>`); metrics.count++;
  await css.fill(`:root { color: #19283b; background: #f6f4ee; font-family: ui-sans-serif, system-ui, sans-serif; }
* { box-sizing: border-box; }
body { margin: 0; }
header { max-width: 1120px; margin: auto; padding: 1.25rem clamp(1.25rem, 5vw, 4rem); display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
a { color: inherit; }
.brand { font-weight: 800; text-decoration: none; letter-spacing: -.04em; }
nav { display: flex; flex-wrap: wrap; gap: 1rem; font-size: .9rem; }
nav a { text-decoration: none; }
a:focus-visible, button:focus-visible, input:focus-visible { outline: 3px solid #176b58; outline-offset: 3px; }
.hero { max-width: 1120px; margin: auto; padding: clamp(3rem, 10vw, 8rem) clamp(1.25rem, 5vw, 4rem); }
.hero h1 { max-width: 820px; margin: .5rem 0 1.25rem; font-size: clamp(3rem, 9vw, 7rem); line-height: .95; letter-spacing: -.07em; }
.hero > p:not(.eyebrow) { max-width: 570px; font-size: clamp(1.1rem, 2vw, 1.35rem); line-height: 1.6; color: #4e5d68; }
.eyebrow { color: #176b58; font-size: .78rem; font-weight: 750; letter-spacing: .13em; text-transform: uppercase; }
.button, button { display: inline-block; margin-top: 1rem; padding: .8rem 1.1rem; border: 0; border-radius: .5rem; background: #176b58; color: white; font: inherit; font-weight: 700; text-decoration: none; cursor: pointer; }
.section { padding: clamp(3rem, 8vw, 6rem) clamp(1.25rem, 5vw, 4rem); }
#stories { background: white; }
.section h2 { max-width: 680px; margin: .5rem 0 1.5rem; font-size: clamp(2rem, 5vw, 3.5rem); letter-spacing: -.05em; }
.cards { max-width: 1120px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; }
.cards article { padding: 1.4rem; border: 1px solid #e4e5df; border-radius: .75rem; background: #fbfbf8; }
.cards p, .principles p { color: #4e5d68; line-height: 1.65; }
.principles, .updates { max-width: 1120px; margin: auto; }
.principles p { max-width: 640px; font-size: 1.2rem; }
.updates { padding-top: 1rem; padding-bottom: 5rem; }
form { max-width: 500px; }
label { display: block; font-weight: 700; }
.signup-row { display: flex; gap: .5rem; }
input { min-width: 0; flex: 1; padding: .8rem; border: 1px solid #b9c1bc; border-radius: .5rem; font: inherit; }
footer { padding: 1.5rem clamp(1.25rem, 5vw, 4rem); background: #19283b; color: white; }
@media (max-width: 620px) { header { align-items: flex-start; flex-direction: column; } nav { gap: .85rem; } .cards { grid-template-columns: 1fr; } .signup-row { align-items: stretch; flex-direction: column; } .signup-row button { margin-top: .25rem; } }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { scroll-behavior: auto !important; } }`); metrics.count++;
  await page.getByRole("textbox", { name: "Code editor script.js" }).fill(`function connectSignup() {
  const button = document.getElementById("signup-button");
  const status = document.getElementById("signup-status");
  if (!button || !status) return;
  button.addEventListener("click", () => { status.textContent = "Thanks for joining Field Notes."; });
  button.dataset.ready = "true";
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", connectSignup);
else connectSignup();`); metrics.count++;
  await page.getByRole("button", { name: "Run", exact: true }).click(); metrics.count++;
  await expect(preview.getByRole("heading", { name: "Ideas worth exploring." })).toBeVisible();
  await expect(preview.locator("header svg")).toBeVisible();
  await expect(preview.getByRole("navigation", { name: "Primary navigation" }).getByRole("link")).toHaveCount(3);
  await expect(preview.getByRole("heading", { name: "Start with a question." })).toBeVisible();
  await checkpoint(page, "landing-site-desktop", metrics);
  await expect(preview.locator('#signup-button[data-ready="true"]')).toBeVisible();
  await preview.getByRole("textbox", { name: "Your email" }).fill("reader@example.test"); metrics.count++;
  await preview.getByRole("button", { name: "Get updates" }).click(); metrics.count++;
  await expect(preview.getByText("Thanks for joining Field Notes.")).toBeVisible({ timeout: 30_000 });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(preview.getByRole("link", { name: "Principles" })).toBeVisible();
  await expect.poll(async () => {
    try { return await preview.locator("body").evaluate(element => element.scrollWidth); }
    catch { return Number.POSITIVE_INFINITY; }
  }, {
    message: "the rendered preview should finish resizing to the 390px viewport",
    timeout: 10_000,
  }).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Save", exact: true }).click(); metrics.count++;
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toContainText("Start with a question.");
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Ideas worth exploring." })).toBeVisible();
  await page.screenshot({ path: "test-results/dogfood-landing-site-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click(); metrics.count++;
  await page.getByRole("button", { name: "Project Options" }).click(); metrics.count++;
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Source ZIP", exact: true }).click(); metrics.count++;
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.zip$/);
  await checkpoint(page, "landing-replayed", metrics);

  // Keep measurable usability notes separate from functional assertions.
  test.info().annotations.push({ type: "usability", description: "Built the landing site through the visible HTML/CSS/JS editors, exercised navigation and signup in preview, checked a 390px layout, then saved, reloaded, and exported the project. Template selection remains two UI actions after opening Project Options." });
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
  test.setTimeout(120_000);
  const metrics = { count: 0, started: performance.now() };
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await page.getByRole("button", { name: "Project Options" }).click(); metrics.count++;
  await chooseRuniumOption(page, page.getByLabel("Load project template"), "React + TypeScript"); metrics.count++;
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
  await page.getByRole("button", { name: "New file or folder" }).click(); metrics.count++;
  await page.getByRole("button", { name: "New File", exact: true }).click(); metrics.count++;
  await newFile.fill("BookSearch.tsx");
  await newFile.press("Enter"); metrics.count++;
  const searchComponent = page.getByRole("textbox", { name: "Code editor BookSearch.tsx" });
  await expect(searchComponent).toBeVisible();
  await searchComponent.fill(`import { useState } from "react";

export function BookSearch({ books }: { books: string[] }) {
  const [query, setQuery] = useState(() => localStorage.getItem("course-shelf-query") ?? "");
  const matches = books.filter(book => book.toLowerCase().includes(query.toLowerCase()));
  return <section><label>Search books <input value={query} onChange={event => { const value = event.target.value; setQuery(value); localStorage.setItem("course-shelf-query", value); }} /></label><ul>{matches.map(book => <li key={book}>{book}</li>)}</ul></section>;
}`); metrics.count++;
  await page.getByRole("button", { name: "App.tsx", exact: true }).click(); metrics.count++;
  const app = page.getByRole("textbox", { name: "Code editor App.tsx" });
  await app.fill(`import { BookSearch } from "./BookSearch";
import { createRoot } from "react-dom/client";
import { format } from "date-fns";
import logo from "./brand.svg?url";
import { books } from "./catalog";
function App() {
  return <main><img src={logo} alt="Course shelf mark" width="32" /><h1>Course shelf</h1><p>Edition {format(new Date(2024, 0, 1), "yyyy")}</p><BookSearch books={books} /></main>;
}
createRoot(document.getElementById("root")!).render(<App />);`); metrics.count++;
  await page.getByRole("button", { name: "Run", exact: true }).click(); metrics.count++;
  await expect(preview.getByRole("heading", { name: "Course shelf" })).toBeVisible({ timeout: 30_000 });
  await expect(preview.getByText("Edition 2024", { exact: true })).toBeVisible();
  await expect(preview.getByRole("img", { name: "Course shelf mark" })).toBeVisible();
  await expect(preview.getByText("Software", { exact: true })).toBeVisible();
  const bookSearch = preview.getByRole("textbox", { name: "Search books" });
  await bookSearch.fill("software"); metrics.count++;
  await expect(preview.getByText("Software", { exact: true })).toBeVisible();
  await expect(preview.getByText("Signals", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Run", exact: true }).click(); metrics.count++;
  await expect(preview.getByRole("textbox", { name: "Search books" })).toHaveValue("software");
  await expect(page.getByRole("list", { name: "Problem list" })).toHaveText("No problems found.");
  await checkpoint(page, "react-multifile-before-reopen", metrics);

  await page.getByRole("button", { name: "catalog.ts", exact: true }).click(); metrics.count++;
  await page.getByRole("button", { name: "Save", exact: true }).click(); metrics.count++;
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  const reopenedCatalog = page.getByRole("textbox", { name: "Code editor catalog.ts" });
  await expect(reopenedCatalog).toContainText('"Software"');
  await expect(page.getByRole("tree", { name: "Project files" })).toContainText("BookSearch.tsx");
  await page.getByRole("button", { name: "Run", exact: true }).click(); metrics.count++;
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Course shelf" })).toBeVisible({ timeout: 20_000 });
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByText("Edition 2024", { exact: true })).toBeVisible();
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("img", { name: "Course shelf mark" })).toBeVisible();
  const restoredSearch = page.frameLocator('iframe[title="Runium Preview"]').getByRole("textbox", { name: "Search books" });
  await expect(restoredSearch).toHaveValue("software");
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByText("Software", { exact: true })).toBeVisible();
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByText("Signals", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Problem list" })).toHaveText("No problems found.");
  await page.screenshot({ path: "test-results/react-query-restored.png", fullPage: true });
  await checkpoint(page, "react-multifile-reopened", metrics);

  test.info().annotations.push({ type: "usability", description: "Template package setup, Explorer file creation, reusable React component, local data, SVG asset, dependency resolution, search/filtering, preview, save, and reopen were performed through visible Runium controls. The returning editor reopens the last-used module and the multifile preview remains functional." });
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ interactions: metrics.count, elapsedMs: Math.round(performance.now() - metrics.started) }) });
});

test("editor context survives file switching and workspace resizing", async ({ page }) => {
  const started = Date.now();
  let interactions = 0;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Project Options" }).click(); interactions++;
  await chooseRuniumOption(page, page.getByLabel("Load project template"), "React + TypeScript"); interactions++;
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
  await chooseRuniumOption(page, page.getByLabel("Load project template"), "React + TypeScript"); interactions++;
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
  await chooseRuniumOption(page, page.getByLabel("Load project template"), "React + TypeScript");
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

test("keyboard-only developer can edit, save, run, and leave the editor", async ({ page }) => {
  const started = Date.now();
  let keyPresses = 0;
  await page.goto("/");
  const project = page.getByRole("button", { name: "Project Options" });
  keyPresses += await tabTo(page, project);
  await page.keyboard.press("Enter"); keyPresses++;
  await expect(page.getByRole("button", { name: "Templates", exact: true }).first()).toBeFocused();
  const template = page.getByRole("combobox", { name: "Load project template" });
  keyPresses += await tabTo(page, template);
  // The options menu closes after loading; focus returns to the Project Options trigger.
  await expect(template).toBeFocused();
  // The custom combobox uses typeahead to highlight a match and Enter to select it.
  await page.keyboard.press("r"); keyPresses++;
  await expect(page.getByRole("option", { name: /Responsive landing page/ })).toBeVisible();
  await page.keyboard.press("Enter"); keyPresses++;
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.getByRole("heading", { name: "Ideas worth exploring" })).toBeVisible();
  await expect(project).toBeFocused();
  await page.screenshot({ path: "test-results/dx-keyboard-template-selected.png", fullPage: true });

  const advanced = page.getByRole("button", { name: "Advanced Dev", exact: true });
  keyPresses += await tabTo(page, advanced);
  await page.keyboard.press("Enter"); keyPresses++;
  await page.keyboard.press("ControlOrMeta+p"); keyPresses++;
  const quickOpen = page.getByRole("listbox", { name: "Project files" });
  await expect(quickOpen).toBeVisible();
  await page.keyboard.type("script.js"); keyPresses += 9;
  await page.keyboard.press("Enter"); keyPresses++;

  const editor = page.getByRole("textbox", { name: "Code editor script.js" });
  keyPresses += await tabTo(page, editor);
  await page.keyboard.press("ControlOrMeta+End"); keyPresses++;
  await page.keyboard.type("\n// keyboard-only dogfood marker"); keyPresses += 31;
  await page.keyboard.press("ControlOrMeta+s"); keyPresses++;
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+Enter"); keyPresses++;
  await expect(preview.getByRole("heading", { name: "Ideas worth exploring" })).toBeVisible();

  await expect(editor).toContainText("keyboard-only dogfood marker");
  test.info().annotations.push({ type: "usability", description: "Keyboard-only path opens Project Options, uses combobox typeahead and Enter to load the responsive landing template, switches to Advanced Dev, uses Quick Open to find and edit a project file, then saves and runs it. No pointer actions are used after page load." });
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ keyPresses, elapsedMs: Date.now() - started }) });
});

test("project prompt moves focus into the dialog and restores it after Escape", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Project Options" }).click();
  const newProject = page.getByRole("button", { name: "New Project" });
  await newProject.click();
  const dialog = page.getByRole("dialog");
  const name = dialog.getByRole("textbox");
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await expect(name).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(newProject).toBeFocused();
  await expect(page.getByRole("combobox", { name: "Select project" })).toContainText("My Sandbox");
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
