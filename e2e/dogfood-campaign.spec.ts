import { expect, test, type Page } from "@playwright/test";
import { acceptRuniumDialog, chooseRuniumOption } from "./helpers/runiumSelect";
import { chooseProjectTemplate, clickProjectSubmenuAction, openProjectSubmenu, openProjectSettings, closeProjectSettings } from "./helpers/projectMenu";
import { chooseVibeModel, connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

/** Open a file in the visible Simple Dev editor, adding a panel when necessary. */
async function openSimpleFile(page: Page, name: string) {
  await page.getByRole("combobox", { name: "Select file for panel 1" }).waitFor();
  const editor = page.getByRole("textbox", { name: "Code editor " + name });
  if (await editor.isVisible()) return;
  const panels = page.getByRole("combobox", { name: /Select file for panel/ });
  const next = (await panels.count()) + 1;
  await page.getByRole("button", { name: "Add editor panel" }).click();
  await chooseRuniumOption(page, page.getByRole("combobox", { name: "Select file for panel " + next, exact: true }), name);
  await expect(editor).toBeVisible();
}

/** Reusable, UI-only dogfood harness. A named disposable project isolates each run. */
async function checkpoint(page: Page, name: string, interactions: { count: number; started: number }) {
  await page.screenshot({ path: `test-results/dogfood-${name}.png`, fullPage: true });
  return { name, interactions: interactions.count, elapsedMs: Math.round(performance.now() - interactions.started) };
}

// CodeMirror virtualizes its DOM. Use editor keyboard input to replace the full
// document, including lines outside the visible viewport.
async function replaceEditor(page: Page, editor: ReturnType<Page["getByRole"]>, source: string) {
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(source);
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
  await page.goto("/workspace?workspace=playground");

  // New Project uses the product's normal naming dialog and creates an isolated project.
  await clickProjectSubmenuAction(page, "New project", "Web project"); metrics.count += 2;
  await acceptRuniumDialog(page, "Dogfood landing template");
  await expect(page.getByRole("combobox", { name: "Select project" })).toContainText("Dogfood landing template");
  await checkpoint(page, "landing-created", metrics);

  await chooseProjectTemplate(page, "Responsive landing page"); metrics.count += 2;
  const html = page.getByRole("textbox", { name: "Code editor index.html" });
  await openSimpleFile(page, "styles.css");
  const css = page.getByRole("textbox", { name: "Code editor styles.css" });
  await openSimpleFile(page, "script.js");
  await expect(html).toContainText("<main class=\"hero\">\n");
  await expect(css).toContainText("body {\n");
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.getByRole("heading", { name: "Ideas worth exploring" })).toBeVisible();
  await checkpoint(page, "landing-formatted", metrics);

  // Keep the explicitly run preview stable while exercising its interactions.
  const settings = await openProjectSettings(page);
  await settings.getByRole("checkbox", { name: "Auto-run preview after edits" }).uncheck();
  await closeProjectSettings(page);


  await replaceEditor(page, html, `<header><a class="brand" href="#home"><svg aria-hidden="true" width="28" height="28" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="#176b58"/><path d="M20 8v24M8 20h24" stroke="#f6f4ee" stroke-width="2"/></svg> Field Notes</a><nav aria-label="Primary navigation"><a href="#stories">Stories</a><a href="#principles">Principles</a><a href="#updates">Updates</a></nav></header>
<main id="home"><section class="hero"><p class="eyebrow">A journal for curious people</p><h1>Ideas worth exploring.</h1><p>Small observations can lead to meaningful change. Find a story, follow your curiosity, and bring one good idea into your week.</p><a class="button" href="#stories">Explore the journal</a></section>
<section id="stories" class="section"><p class="eyebrow">From the journal</p><h2>Start with a question.</h2><div class="cards"><article><h3>Notice more</h3><p>Make space for details that usually pass by.</p></article><article><h3>Make a small thing</h3><p>Try a tiny experiment and learn from the result.</p></article><article><h3>Share the spark</h3><p>Invite someone else to add their perspective.</p></article></div></section>
<section id="principles" class="section principles"><h2>Make room for wonder.</h2><p>Field Notes is a quiet corner for people who like to learn by making, observing, and sharing.</p></section>
<section id="updates" class="section updates"><h2>A thoughtful note, now and then.</h2><div id="signup"><label for="email">Your email</label><div class="signup-row"><input id="email" type="email" placeholder="you@example.com"><button type="button" id="signup-button">Get updates</button></div><p id="signup-status" aria-live="polite"></p></div></section></main>
<footer>Field Notes · Keep looking closer.</footer>`); metrics.count++;
  await replaceEditor(page, css, `:root { color: #19283b; background: #f6f4ee; font-family: ui-sans-serif, system-ui, sans-serif; }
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
  await replaceEditor(page, page.getByRole("textbox", { name: "Code editor script.js" }), `function connectSignup() {
  const button = document.getElementById("signup-button");
  const status = document.getElementById("signup-status");
  if (!button || !status) return;
  button.addEventListener("click", () => { status.textContent = "Thanks for joining Field Notes."; });
  button.dataset.ready = "true";
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", connectSignup);
else connectSignup();`); metrics.count++;
  await page.getByRole("button", { name: "Run", exact: true }).click(); metrics.count++;
  await expect(preview.getByRole("heading", { name: "Ideas worth exploring." })).toBeVisible({ timeout: 20_000 });
  await expect(preview.locator("header svg")).toBeVisible({ timeout: 20_000 });
  await expect(preview.getByRole("navigation", { name: "Primary navigation" }).getByRole("link")).toHaveCount(3);
  await expect(preview.getByRole("heading", { name: "Start with a question." })).toBeVisible({ timeout: 20_000 });
  await checkpoint(page, "landing-site-desktop", metrics);
  const signupButton = preview.locator('#signup-button[data-ready="true"]');
  await expect(signupButton).toBeVisible({ timeout: 15_000 });
  await preview.getByRole("textbox", { name: "Your email" }).fill("reader@example.test"); metrics.count++;
  await signupButton.click({ timeout: 15_000 }); metrics.count++;
  await expect(preview.locator("#signup-status")).toHaveText("Thanks for joining Field Notes.", { timeout: 15_000 });
  await page.screenshot({ path: "test-results/dogfood-landing-signup-confirmed.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(preview.getByRole("link", { name: "Principles" })).toBeVisible();
  await expect.poll(async () => {
    try { return await preview.locator("body").evaluate(element => element.scrollWidth); }
    catch { return Number.POSITIVE_INFINITY; }
  }, {
    message: "the rendered preview should finish resizing to the 390px viewport",
    timeout: 10_000,
  }).toBeLessThanOrEqual(390);
  await page.keyboard.press("ControlOrMeta+s"); metrics.count++;
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toContainText("Start with a question.");
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Ideas worth exploring." })).toBeVisible();
  await page.screenshot({ path: "test-results/dogfood-landing-site-mobile.png", fullPage: true });
  const downloadPromise = page.waitForEvent("download");
  await clickProjectSubmenuAction(page, "Export", "Source ZIP"); metrics.count += 2;
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.zip$/);
  await checkpoint(page, "landing-replayed", metrics);

  // Keep measurable usability notes separate from functional assertions.
  test.info().annotations.push({ type: "usability", description: "Built the landing site through the visible HTML/CSS/JS editors, exercised navigation and signup in preview, checked a 390px layout, then saved, reloaded, and exported the project. Template selection remains two UI actions after opening Project Options." });
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ interactions: metrics.count, elapsedMs: Math.round(performance.now() - metrics.started) }) });
});

test("Vibe Code is a third project-linked workspace with accessible controls and safe proposal gating", async ({ page }) => {
  const interactions = { count: 0, started: performance.now() };
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.goto("/workspace");
  const projectPicker = page.getByRole("combobox", { name: "Select project" });
  const originalProject = await projectPicker.getAttribute("data-value");
  expect(originalProject).toBeTruthy();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click(); interactions.count++;
  await expect(page.getByRole("region", { name: "Vibe Code workspace" })).toBeVisible();
  await expect(page.getByLabel("Conversation history")).toBeVisible();
  await expect(page.getByRole("button", { name: "AI Connections", exact: true })).toContainText("Connect AI");
  await expect(page.getByRole("button", { name: "Send message" })).toBeDisabled();
  await page.getByLabel("Message Runium").fill("Explain the active project and suggest one small improvement."); interactions.count++;
  let responseNumber = 0;
  let providerCall = 0;
  await page.route("**/api/vibe", route => {
    const requestBody = route.request().postDataJSON() as { action?: string; messages?: { content?: string }[] };
    if (requestBody.action === "models") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ models: [{ id: "qwen3-coder:480b", name: "qwen3-coder:480b" }] }) });
    if (requestBody.action === "test") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ tested: true, provider: "ollama", model: "qwen3-coder:480b" }) });
    if (requestBody.messages?.some(message => message.content?.includes("Cancel generation for test."))) {
      return new Promise<void>(resolve => setTimeout(() => { void route.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: vibeEventStream("") }).catch(() => undefined).finally(resolve); }, 1200));
    }
    if (providerCall++ === 0) return route.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ error: "temporary provider failure" }) });
    if (providerCall === 2) return route.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ error: "temporary provider failure" }) });
    const responses = [
      [{ path: "index.html", content: "<main><h1>Proposed result</h1></main>" }],
      [{ path: "index.html", content: "<main><h1>Stale proposal</h1></main>" }],
      [{ op: "rename", path: "script.js", to: "main.js" }],
      [{ op: "delete", path: "styles.css" }],
      [{ op: "package-add", packageName: "date-fns" }],
    ];
    const proposed = JSON.stringify({ changes: responses[responseNumber++] ?? [] });
    return route.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: vibeEventStream("I prepared a reviewable change. " + proposed) });
  });
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("button", { name: "Attach context" }).click();
  await page.getByRole("checkbox", { name: /Allow project file context/ }).check();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("button", { name: "Send message" }).click(); interactions.count++;
  await expect(page.getByRole("alert")).toContainText("temporary provider failure");
  await page.getByRole("button", { name: "Retry", exact: true }).click(); interactions.count++;
  await expect(page.getByRole("alert")).toContainText("temporary provider failure");
  await page.getByRole("button", { name: "Retry", exact: true }).click(); interactions.count++;
  await expect(page.getByRole("button", { name: "Changes (1)" })).toBeVisible();
  await expect(page.getByText("I prepared a reviewable change.")).toBeVisible();
  await page.getByRole("button", { name: "Changes (1)", exact: true }).click();
  await page.screenshot({ path: "docs/design/evidence/vibe-code-review-1280.png", fullPage: true });
  await page.getByRole("button", { name: "Source", exact: true }).click(); interactions.count++;
  await expect(page.getByRole("tree", { name: "Project files" })).toBeVisible();
  await page.getByRole("button", { name: "Changes (1)", exact: true }).click(); interactions.count++;
  await expect(page.locator(".rn-vibe-changes").getByRole("button", { name: "index.html" })).toBeVisible();
  await page.getByRole("button", { name: "Accept", exact: true }).click(); interactions.count++;
  await expect(page.getByRole("button", { name: "Changes", exact: true })).toBeVisible();
  await page.getByLabel("Message Runium").fill("Make one more change.");
  await page.getByRole("button", { name: "Send message" }).click(); interactions.count++;
  await expect(page.getByRole("button", { name: "Changes (1)" })).toBeVisible();
  await page.getByRole("button", { name: "Source", exact: true }).click(); interactions.count++;
  await page.getByRole("textbox", { name: "Code editor index.html" }).fill("<main><h1>Manual edit</h1></main>"); interactions.count++;
  await page.getByRole("button", { name: "Changes (1)", exact: true }).click(); interactions.count++;
  await page.getByRole("button", { name: "Accept", exact: true }).click(); interactions.count++;
  await expect(page.getByRole("alert")).toContainText("changed after the proposal");
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  await page.getByLabel("Message Runium").fill("Rename script.js to main.js.");
  await page.getByRole("button", { name: "Send message" }).click(); interactions.count++;
  await expect(page.getByRole("button", { name: "Changes (1)" })).toBeVisible();
  await page.getByRole("button", { name: "Changes (1)", exact: true }).click();
  await page.getByRole("button", { name: "Accept", exact: true }).click(); interactions.count++;
  await page.getByRole("button", { name: "Source", exact: true }).click();
  await expect(page.getByRole("tree", { name: "Project files" }).getByRole("treeitem", { name: /^main\.js/ })).toBeVisible();
  await page.getByLabel("Message Runium").fill("Delete the stylesheet.");
  await page.getByRole("button", { name: "Send message" }).click(); interactions.count++;
  await expect(page.getByRole("button", { name: "Changes (1)" })).toBeVisible();
  await page.getByRole("button", { name: "Changes (1)", exact: true }).click();
  await page.getByRole("button", { name: "Accept", exact: true }).click(); interactions.count++;
  await page.getByRole("button", { name: "Source", exact: true }).click();
  await expect(page.getByRole("tree", { name: "Project files" }).getByRole("treeitem", { name: /^styles\.css/ })).toHaveCount(0);
  await page.getByLabel("Message Runium").fill("Add date-fns as a dependency.");
  await page.getByRole("button", { name: "Send message" }).click(); interactions.count++;
  await expect(page.getByRole("button", { name: "Changes (1)" })).toBeVisible();
  await page.getByRole("button", { name: "Changes (1)", exact: true }).click();
  await page.getByRole("button", { name: "Accept", exact: true }).click(); interactions.count++;
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "Packages", exact: true }).click();
  await expect(page.getByText("date-fns", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.getByRole("button", { name: "New conversation" }).click();
  await page.getByRole("button", { name: "Conversation history" }).click();
  await page.screenshot({ path: "docs/design/evidence/vibe-code-history-1280.png", fullPage: true });
  await page.locator(".rn-vibe-history-open").filter({ hasText: "Explain the active project" }).click();
  await expect(page.getByText("Explain the active project and suggest one small improvement.")).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 450 });
  const messages = page.locator(".rn-vibe-messages");
  await messages.evaluate(element => { element.scrollTop = element.scrollHeight; });
  await messages.evaluate(element => { element.scrollTop = 0; });
  await expect(page.getByRole("button", { name: "Jump to latest" })).toBeVisible();
  await page.getByRole("button", { name: "Jump to latest" }).click();
  await expect.poll(() => page.locator(".rn-vibe-messages").evaluate(element => element.scrollHeight - element.scrollTop - element.clientHeight)).toBeLessThan(100);
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.getByLabel("Message Runium").fill("Cancel generation for test.");
  await page.getByRole("button", { name: "Send message" }).click(); interactions.count++;
  await expect(page.getByRole("button", { name: "Stop generation" })).toBeVisible();
  await page.getByRole("button", { name: "Stop generation" }).click(); interactions.count++;
  await expect(page.getByRole("button", { name: "Send message" })).toBeVisible();
  await expect(page.getByLabel("Message Runium")).toHaveValue("Cancel generation for test.");
  await expect(page.getByRole("alert")).toHaveCount(0);
  const resizeHandle = page.getByRole("separator", { name: "Resize conversation panel" });
  const beforeKeyboardResize = await resizeHandle.boundingBox();
  await resizeHandle.focus(); await page.keyboard.press("ArrowLeft");
  const afterKeyboardResize = await resizeHandle.boundingBox();
  expect(beforeKeyboardResize && afterKeyboardResize && afterKeyboardResize.x < beforeKeyboardResize.x).toBe(true);
  await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Preview", exact: true }).click(); interactions.count++;
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Manual edit" })).toBeVisible();
  await page.screenshot({ path: "test-results/dogfood-vibe-empty-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Chat", exact: true }).click();
  await page.screenshot({ path: "docs/design/evidence/vibe-code-chat-390.png", fullPage: true });
  await expect(page.getByLabel("Message Runium")).toBeVisible();
  await expect(page.getByRole("button", { name: "Advanced Dev", exact: true })).toBeHidden();
  await page.setViewportSize({ width: 820, height: 844 });
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click(); interactions.count++;
  await expect(page.getByRole("button", { name: "Advanced Dev", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click(); interactions.count++;
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByLabel("Message Runium")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Vibe workspace surface" }).getByRole("button", { name: "Preview", exact: true })).toBeVisible();
  const projectTriggerBox = await page.getByRole("button", { name: "Project Options" }).boundingBox();
  const mobileModeBox = await page.getByRole("group", { name: "Workspace mode" }).boundingBox();
  expect(projectTriggerBox && mobileModeBox && mobileModeBox.y >= projectTriggerBox.y + projectTriggerBox.height).toBe(true);
  await page.getByRole("button", { name: "Project Options" }).click(); interactions.count++;
  await expect(page.locator(".rn-project-submenu").filter({ hasText: "New project" }).locator("summary")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(projectPicker).toHaveAttribute("data-value", originalProject!);
  await page.getByRole("button", { name: "Source", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toContainText("Manual edit");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await page.screenshot({ path: "test-results/dogfood-vibe-mobile-preview.png", fullPage: true });
  const mobilePreviewFits = await page.locator(".runium-preview-surface").evaluate(element => {
    const frame = element.querySelector("iframe"); return !!frame && frame.getBoundingClientRect().height <= element.getBoundingClientRect().height + 1;
  });
  expect(mobilePreviewFits).toBe(true);
  await page.getByRole("button", { name: "Chat", exact: true }).click();
  const mobileComposerBounds = await page.locator(".rn-vibe-composer").evaluate(element => {
    const box = (rect: DOMRect) => ({ x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height), bottom: Math.round(rect.bottom), right: Math.round(rect.right) });
    return { composer: box(element.getBoundingClientRect()), chat: box(element.closest(".rn-vibe-chat")!.getBoundingClientRect()) };
  });
  expect(mobileComposerBounds.composer.bottom <= mobileComposerBounds.chat.bottom + 1 && mobileComposerBounds.composer.x >= mobileComposerBounds.chat.x && mobileComposerBounds.composer.right <= mobileComposerBounds.chat.right, `mobile composer remains fully visible: ${JSON.stringify(mobileComposerBounds)}`).toBe(true);
  await page.screenshot({ path: "test-results/dogfood-vibe-mobile.png", fullPage: true });
  test.info().annotations.push({ type: "usability", description: "Third-view switch keeps the selected project. Without a credential, the UI gives explicit feedback and fabricates no response. A deterministic streamed provider fixture produces a reviewable file proposal, which is accepted from the Changes surface and appears in the shared editor and preview." });
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ interactions: interactions.count, elapsedMs: Math.round(performance.now() - interactions.started) }) });
});

test("Vibe Code dogfood builds and reviews a useful MarketDemand utility", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const html = [
    '<main class="shell"><header><p class="eyebrow">MARKETDEMAND / PLANNING</p><h1>MarketDemand forecast</h1><p>Estimate monthly demand before choosing a launch price.</p></header>',
    '<section class="planner"><div class="controls"><label for="price">Average price <strong id="price-value"></strong></label><input id="price" aria-label="Average price" type="range" min="25" max="125" value="55">',
    '<label for="reach">Reachable buyers <strong id="reach-value"></strong></label><input id="reach" aria-label="Reachable buyers" type="range" min="500" max="6000" step="100" value="2400">',
    '<p class="note">Directional estimate based on a simple price sensitivity curve.</p></div><div class="result"><p class="eyebrow">ESTIMATED MONTHLY ORDERS</p><strong id="orders" aria-live="polite"></strong><p>Use this range to compare launch assumptions.</p></div></section>',
    '<section class="signals"><article><span>Demand signal</span><strong id="signal">Balanced</strong></article><article><span>Estimated revenue</span><strong id="revenue"></strong></article></section></main>',
  ].join("");
  const css = [
    "*{box-sizing:border-box}body{margin:0;background:#f3f5f8;color:#162334;font:16px system-ui,sans-serif}.shell{width:min(900px,calc(100% - 32px));margin:56px auto}.eyebrow{color:#59708a;font-size:11px;font-weight:700;letter-spacing:.12em}h1{margin:8px 0;font-size:clamp(28px,5vw,44px);letter-spacing:-.04em}.shell>header>p:last-child,.result>p:last-child,.note{color:#657386;line-height:1.5}.planner{display:grid;grid-template-columns:1.1fr .9fr;gap:18px;margin-top:28px}.controls,.result{padding:24px;border:1px solid #d7e0ea;border-radius:14px;background:#fff}.controls label{display:flex;justify-content:space-between;gap:12px;margin:4px 0 9px;font-size:13px}.controls input{width:100%;margin:0 0 24px;accent-color:#326ed2}.note{font-size:12px}.result{display:flex;flex-direction:column;justify-content:center;min-height:220px;background:#17283e;color:#fff}.result .eyebrow{color:#a8c8f7}.result>strong{font-size:48px;letter-spacing:-.05em}.result>p:last-child{color:#bdc9d8}.signals{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px}.signals article{display:grid;gap:6px;padding:17px 20px;border:1px solid #d7e0ea;border-radius:10px;background:#fff}.signals span{color:#68788a;font-size:12px}.signals strong{font-size:18px}@media(max-width:650px){.shell{margin:26px auto}.planner{grid-template-columns:1fr;gap:10px}.controls,.result{padding:18px}.result{min-height:170px}.result>strong{font-size:40px}.signals{gap:8px}.signals article{padding:13px}}",
  ].join("");
  const js = [
    'const price=document.getElementById("price"),reach=document.getElementById("reach");',
    'function update(){const p=Number(price.value),r=Number(reach.value);const demand=Math.round(r*0.42*Math.exp(-0.018*(p-25)));document.getElementById("price-value").textContent="$"+p;document.getElementById("reach-value").textContent=r.toLocaleString();document.getElementById("orders").textContent=demand.toLocaleString();document.getElementById("revenue").textContent="$"+(demand*p).toLocaleString();document.getElementById("signal").textContent=demand>1300?"Strong":demand>650?"Balanced":"Niche";}',
    'price.addEventListener("input",update);reach.addEventListener("input",update);update();',
  ].join("");
  const responseText = "The project now has a small price sensitivity planner with editable reach and price assumptions." + JSON.stringify({ changes: [
    { path: "index.html", content: html },
    { path: "styles.css", content: css },
    { path: "script.js", content: js },
  ] });
  await installVibeProviderMock(page, route => route.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: vibeEventStream(responseText) }));
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("button", { name: "Attach context" }).click();
  await page.getByRole("checkbox", { name: /Allow project file context/ }).check();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByLabel("Message Runium").fill("Build a MarketDemand utility to explore how price and reachable buyers affect monthly orders.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("button", { name: "Changes (3)" })).toBeVisible();
  await page.getByRole("button", { name: "Changes (3)", exact: true }).click();
  await expect(page.getByRole("button", { name: "Accept all", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Accept all", exact: true }).click();
  await expect(page.getByRole("button", { name: "Changes", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.getByRole("heading", { name: "MarketDemand forecast" })).toBeVisible();
  await expect(preview.getByText("$", { exact: false }).first()).toBeVisible();
  const orders = preview.locator("#orders");
  const before = await orders.textContent();
  const slider = preview.getByRole("slider", { name: "Average price" });
  await slider.press("End");
  await expect.poll(() => orders.textContent()).not.toBe(before);
  await page.screenshot({ path: "test-results/dogfood-vibe-marketdemand-desktop.png", fullPage: true });
  await page.screenshot({ path: "docs/design/evidence/vibe-code-marketdemand-1440.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(preview.getByRole("heading", { name: "MarketDemand forecast" })).toBeVisible();
  await page.screenshot({ path: "test-results/dogfood-vibe-marketdemand-mobile.png", fullPage: true });
  await page.screenshot({ path: "docs/design/evidence/vibe-code-marketdemand-390.png", fullPage: true });
  test.info().annotations.push({ type: "usability", description: "A deterministic provider stream proposed a three-file MarketDemand pricing utility. The user reviewed and accepted the grouped diff, exercised the live preview controls, and inspected desktop and mobile renderings. The workflow is UI integration evidence, not live-provider verification." });
});

test("Vibe context, drafts, and panel geometry remain usable across viewport sizes", async ({ page }) => {
  await installVibeProviderMock(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await chooseVibeModel(page, "qwen3.5:397b");
  await chooseVibeModel(page, "qwen3-coder:480b");
  await expect(page.locator(".rn-vibe-context-chips button")).toHaveCount(1);
  await page.getByRole("button", { name: "Attach context" }).click();
  await expect(page.getByText(/Choose which files to share with/)).toBeVisible();
  await page.getByRole("button", { name: "Clear files" }).click();
  await page.getByRole("button", { name: /Attach active file/ }).click();
  await page.getByRole("searchbox", { name: "Search project context" }).fill("styles.css");
  const styleContext = page.locator(".rn-vibe-context-row").filter({ hasText: "styles.css" });
  await expect(styleContext).toHaveCount(1);
  await styleContext.locator("input").check();
  await expect(page.locator(".rn-vibe-context-chips button")).toHaveCount(2);
  await page.getByRole("searchbox", { name: "Search project context" }).fill("");
  await page.screenshot({ path: "docs/design/evidence/vibe-code-context-picker-1280.png", fullPage: true });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Attach context" })).toHaveAttribute("aria-expanded", "false");
  await page.getByLabel("Message Runium").fill("Keep this draft after reload.");
  await page.reload();
  await expect(page.getByRole("region", { name: "Vibe Code workspace" })).toBeVisible();
  await expect(page.getByLabel("Message Runium")).toHaveValue("Keep this draft after reload.");
  const geometry: { width: number; overflow: number; outside: boolean }[] = [];
  for (const width of [390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const layout = await page.locator(".rn-vibe").evaluate(element => {
      const root = element.getBoundingClientRect();
      const children = [...element.children].filter(child => child.getBoundingClientRect().width > 0);
      return { overflow: element.scrollWidth - element.clientWidth, outside: children.some(child => child.getBoundingClientRect().left < root.left - 1 || child.getBoundingClientRect().right > root.right + 1) };
    });
    geometry.push({ width, ...layout });
  }
  for (const item of geometry) {
    expect(item.overflow, "no horizontal overflow at " + item.width + "px").toBeLessThanOrEqual(1);
    expect(item.outside, "all workspace children stay inside at " + item.width + "px").toBe(false);
  }
  await page.setViewportSize({ width: 390, height: 540 });
  await page.getByRole("button", { name: "Chat", exact: true }).click();
  const compactComposer = await page.locator(".rn-vibe-composer").evaluate(element => {
    const composer = element.getBoundingClientRect();
    const chat = element.closest(".rn-vibe-chat")!.getBoundingClientRect();
    return { composerBottom: composer.bottom, chatBottom: chat.bottom, composerHeight: composer.height };
  });
  expect(compactComposer.composerBottom).toBeLessThanOrEqual(compactComposer.chatBottom + 1);
  await page.screenshot({ path: "docs/design/evidence/vibe-code-mobile-keyboard-390.png", fullPage: true });
  await page.evaluate(() => { document.documentElement.style.zoom = "110%"; });
  const zoomOverflow = await page.locator(".rn-vibe").evaluate(element => element.scrollWidth - element.clientWidth);
  expect(zoomOverflow).toBeLessThanOrEqual(1);
  await page.evaluate(() => { document.documentElement.style.zoom = "100%"; });
  await page.setViewportSize({ width: 1440, height: 900 });
  const resize = page.getByRole("separator", { name: "Resize conversation panel" });
  const before = await resize.boundingBox();
  await resize.focus();
  await page.keyboard.press("ArrowRight");
  const after = await resize.boundingBox();
  expect(before && after && after.x > before.x).toBe(true);
  await page.getByRole("button", { name: "Collapse conversation panel" }).click();
  await expect(page.getByRole("separator", { name: "Resize conversation panel" })).toHaveCount(0);
  await page.reload();
  const restoreConversation = page.getByRole("complementary", { name: "Vibe Code conversation" }).getByRole("button", { name: "Restore conversation panel" });
  await expect(restoreConversation).toBeVisible();
  await page.screenshot({ path: "docs/design/evidence/vibe-code-collapsed-1440.png", fullPage: true });
  await restoreConversation.click();
  await expect(page.getByLabel("Message Runium")).toHaveValue("Keep this draft after reload.");
  test.info().annotations.push({ type: "usability", description: "The context picker started with one active file, attached a second file after search, preserved an unsent prompt across reload, and kept its panels inside 390, 768, 1024, 1280, 1440, and 1920 pixel viewports plus 110% zoom. A reduced 540px mobile visual viewport kept the composer visible; keyboard resizing and persistent collapse/restore were also exercised." });
});

test("Vibe Code explains an unavailable provider and keeps send disabled", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await expect(page.getByRole("button", { name: "AI Connections", exact: true })).toContainText("Connect AI");
  await page.getByLabel("Message Runium").fill("Explain this project.");
  await expect(page.getByRole("button", { name: "Send message" })).toBeDisabled();
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  await expect(page.getByLabel("Ollama API key")).toBeVisible();
  await expect(page.getByText(/this tab’s memory/)).toBeVisible();
});

test("Vibe provider settings accept a session key without saving it in browser storage", async ({ page }) => {
  await installVibeProviderMock(page);
  const seenKeys: string[] = [];
  page.on("request", request => {
    if (request.url().endsWith("/api/vibe")) {
      const key = request.headers()["x-runium-provider-key"];
      if (key) seenKeys.push(key);
    }
  });
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  const testKey = await connectVibe(page, "e2e-session-only-key");
  await page.getByRole("button", { name: "Test model", exact: true }).click();
  await expect(page.locator(".rn-ai-notice[role='status']")).toContainText("answered a short model test");
  expect(seenKeys.length).toBeGreaterThanOrEqual(2);
  expect(seenKeys.every(key => key === testKey)).toBe(true);
  const persisted = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
  expect(persisted).not.toContain(testKey);
  await page.screenshot({ path: "docs/design/evidence/vibe-provider-settings-1280.png", fullPage: true });
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  await expect(page.getByLabel("Ollama API key")).toHaveValue("");
  await expect(page.getByRole("button", { name: "AI Connections", exact: true })).toContainText("Connect AI");
});

test("Vibe code blocks copy the exact fenced source", async ({ page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await installVibeProviderMock(page, route => route.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: vibeEventStream("Here is the example.\n\n```ts\nconst answer = 42;\nconsole.log(answer);\n```") }));
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByLabel("Message Runium").fill("Show a short TypeScript example.");
  await page.getByRole("button", { name: "Send message" }).click();
  const copy = page.getByRole("button", { name: "Copy code" });
  await expect(copy).toBeVisible();
  await copy.click();
  await expect(page.getByRole("button", { name: "Code copied" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe("const answer = 42;\nconsole.log(answer);");
});

test("workspace control stress: 50 view switches, 30 resizes, 30 menu cycles, 20 maximize/restore cycles", async ({ page }) => {
  test.setTimeout(90_000);
  const started = performance.now(); let interactions = 0; const viewSwitchLatencies: number[] = [];
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  const modes = ["Simple Dev", "Advanced Dev", "Vibe Code"];
  for (let i = 0; i < 50; i++) {
    const mode = page.getByRole("button", { name: modes[i % modes.length]!, exact: true });
    const switchStarted = performance.now();
    await mode.click(); interactions++;
    await expect(mode).toHaveAttribute("aria-pressed", "true");
    viewSwitchLatencies.push(performance.now() - switchStarted);
  }
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click(); interactions++;
  const separator = page.getByRole("separator", { name: "Resize conversation panel" });
  for (let i = 0; i < 30; i++) {
    const box = await separator.boundingBox(); expect(box).not.toBeNull();
    const centerX = box!.x + box!.width / 2; const centerY = box!.y + box!.height / 2;
    await page.mouse.move(centerX, centerY); await page.mouse.down();
    await page.mouse.move(centerX + (i % 2 ? -14 : 14), centerY, { steps: 2 }); await page.mouse.up(); interactions++;
  }
  await expect(separator).toBeVisible();
  for (let i = 0; i < 30; i++) {
    const trigger = page.getByRole("button", { name: "Project Options" });
    await trigger.click(); interactions++;
    await expect(page.locator(".rn-project-submenu").filter({ hasText: "New project" }).locator("summary")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  }
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click(); interactions++;
  const htmlPanel = page.locator(".cs-playground-editor").filter({ has: page.getByRole("textbox", { name: "Code editor index.html" }) });
  for (let i = 0; i < 20; i++) {
    await htmlPanel.getByRole("button", { name: "Maximize editor panel" }).click(); interactions++;
    await expect(htmlPanel.getByRole("button", { name: "Restore editor panel" })).toBeVisible();
    await htmlPanel.getByRole("button", { name: "Restore editor panel" }).click(); interactions++;
  }
  await page.screenshot({ path: "test-results/dogfood-control-stress-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click(); interactions++;
  await expect(page.getByLabel("Message Runium")).toBeVisible();
  await page.screenshot({ path: "test-results/dogfood-control-stress-mobile.png", fullPage: true });
  const sortedSwitches = [...viewSwitchLatencies].sort((a, b) => a - b);
  const metrics = { interactions, viewSwitches: 50, viewSwitchP50Ms: Math.round(sortedSwitches[24]!), viewSwitchP95Ms: Math.round(sortedSwitches[47]!), resizes: 30, menuCycles: 30, maximizeRestoreCycles: 20, elapsedMs: Math.round(performance.now() - started) };
  console.log("[Workspace stress]", JSON.stringify(metrics));
  test.info().annotations.push({ type: "metrics", description: JSON.stringify(metrics) });
  test.info().annotations.push({ type: "usability", description: "Repeated desktop view, resize, popover and editor maximize/restore actions completed without losing the Vibe composer, project controls or menu focus restoration. Dockview cross-panel rearrangement remains outside this sequence." });
});

test("Dockview stress: 20 panel docking rearrangements preserve both groups", async ({ page }) => {
  const started = performance.now();
  const latencies: number[] = [];
  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  const panelTab = () => page.locator(".dv-tab").filter({ hasText: /^Problems$/ });
  const targetGroup = (name: string) => page.locator(".dv-tabs-and-actions-container").filter({ hasText: name }).first();
  await expect(panelTab()).toBeVisible();
  await page.screenshot({ path: "test-results/dockview-stress-before.png", fullPage: true });
  for (let index = 0; index < 20; index++) {
    const destinationName = index % 2 === 0 ? "Editor" : "Console";
    const destination = targetGroup(destinationName);
    const bounds = await destination.boundingBox();
    expect(bounds, `dock target ${destinationName} has a visible target zone`).not.toBeNull();
    const actionStarted = performance.now();
    if (index === 0) {
      const source = await panelTab().boundingBox();
      expect(source).not.toBeNull();
      await page.mouse.move(source!.x + source!.width / 2, source!.y + source!.height / 2);
      await page.mouse.down();
      await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + 18, { steps: 8 });
      await expect(page.locator(".dv-drop-target-selection")).toBeVisible();
      const highlightedAt = performance.now();
      await page.screenshot({ path: "test-results/dockview-stress-drop-zone.png", fullPage: true });
      const screenshotMs = performance.now() - highlightedAt;
      await page.mouse.up();
      latencies.push(performance.now() - actionStarted - screenshotMs);
    } else {
      await panelTab().dragTo(destination, {
        targetPosition: { x: Math.max(10, Math.min(bounds!.width - 10, bounds!.width / 2)), y: Math.min(18, bounds!.height / 2) },
        steps: 8,
      });
      latencies.push(performance.now() - actionStarted);
    }
    await expect(destination.locator(".dv-tab").filter({ hasText: /^Problems$/ })).toBeVisible();
    if (index === 0 || index === 9) await page.screenshot({ path: `test-results/dockview-stress-${index + 1}.png`, fullPage: true });
  }
  await expect(targetGroup("Console").locator(".dv-tab").filter({ hasText: /^Problems$/ })).toBeVisible();
  await expect(targetGroup("Editor").locator(".dv-tab").filter({ hasText: /^Problems$/ })).toHaveCount(0);
  await expect(page.getByTitle("Runium Preview")).toBeVisible();
  await expect(page.getByRole("tree", { name: "Project files" })).toBeVisible();
  await page.screenshot({ path: "test-results/dockview-stress-after.png", fullPage: true });
  expect(pageErrors).toEqual([]);
  const sorted = [...latencies].sort((a, b) => a - b);
  const metrics = { dockingOperations: latencies.length, p50Ms: Math.round(sorted[9]!), p95Ms: Math.round(sorted[18]!), elapsedMs: Math.round(performance.now() - started), pageErrors: pageErrors.length };
  console.log("[Dockview stress]", JSON.stringify(metrics));
  test.info().annotations.push({ type: "metrics", description: JSON.stringify(metrics) });
  test.info().annotations.push({ type: "usability", description: "Moved the visible Problems tab back and forth between the Editor and diagnostics groups 20 times. Both docking targets, Explorer and Preview remained available. This covers docking into an existing group; nested splits and edge-indicator previews are covered in e2e/window-management.spec.ts." });
});

test("dogfood interactive JavaScript, runtime error recovery, and project continuity", async ({ page }) => {
  const metrics = { count: 0, started: performance.now() };
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/workspace?workspace=playground");
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await openSimpleFile(page, "script.js");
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
  await page.keyboard.press("ControlOrMeta+s"); metrics.count++;
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await expect(javascript).toContainText("Recovered preview");
  await page.reload();
  const advanced = page.getByRole("button", { name: "Advanced Dev", exact: true });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }).click();
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "script.js", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor script.js" }).first()).toContainText("Recovered preview");
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Recovered preview" })).toBeVisible();
  await checkpoint(page, "javascript-recovered-reopened", metrics);

  test.info().annotations.push({ type: "usability", description: "The visible editor, explicit Run action, Debug Console, Save, and reload completed the JavaScript error/recovery workflow without project setup or data-reset steps." });
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ interactions: metrics.count, elapsedMs: Math.round(performance.now() - metrics.started) }) });
});

test("dogfood returning developer reopens and edits a multifile React project", async ({ page }) => {
  test.setTimeout(120_000);
  const metrics = { count: 0, started: performance.now() };
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/workspace?workspace=playground");
  await page.getByRole("button", { name: "Project Options" }).click(); metrics.count++;
  await chooseProjectTemplate(page, "React + TypeScript"); metrics.count++;
  await page.getByRole("button", { name: "Settings", exact: true }).click(); metrics.count++;
  const npmSearch = page.getByRole("searchbox", { name: "Search npm packages" });
  await npmSearch.fill("date-fns");
  await page.getByRole("button", { name: "Search", exact: true }).click(); metrics.count++;
  await expect(page.getByText(/date-fns@/).first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Add", exact: true }).first().click(); metrics.count++;
  await expect(page.getByRole("button", { name: /date-fns@/ })).toBeVisible();
  await page.getByRole("button", { name: "Close settings" }).click(); metrics.count++;
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click(); metrics.count++;
  await page.getByRole("button", { name: "Files", exact: true }).click(); metrics.count++;

  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(page.getByRole("tree", { name: "Project files" })).toContainText("App.tsx");
  await expect(page.getByRole("tree", { name: "Project files" })).toContainText("index.html");
  await expect(preview.locator("body")).toContainText("Count:");
  await checkpoint(page, "react-multifile-before-edit", metrics);

  await page.getByRole("button", { name: "Explorer actions" }).click(); metrics.count++;
  await page.getByRole("menuitem", { name: "New File", exact: true }).click(); metrics.count++;
  const newFile = page.getByPlaceholder("src/utils.js");
  await newFile.fill("catalog.ts");
  await newFile.press("Enter"); metrics.count++;
  const catalog = page.getByRole("textbox", { name: "Code editor catalog.ts" });
  await expect(catalog).toBeVisible();
  await catalog.fill('export const books = ["Signals", "Systems", "Software"];'); metrics.count++;
  await page.getByRole("button", { name: "Explorer actions" }).click(); metrics.count++;
  await page.getByRole("menuitem", { name: "New File", exact: true }).click(); metrics.count++;
  await newFile.fill("brand.svg");
  await newFile.press("Enter"); metrics.count++;
  const brand = page.getByRole("textbox", { name: "Code editor brand.svg" });
  await expect(brand).toBeVisible();
  await brand.fill('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#2563eb"/><path d="M7 12h10M12 7v10" stroke="white" stroke-width="2"/></svg>'); metrics.count++;
  await page.getByRole("button", { name: "Explorer actions" }).click(); metrics.count++;
  await page.getByRole("menuitem", { name: "New File", exact: true }).click(); metrics.count++;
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
  await expect(preview.getByRole("heading", { name: "Course shelf" })).toBeVisible();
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

  await page.getByRole("group", { name: "Open files" }).getByRole("button", { name: "catalog.ts", exact: true }).click(); metrics.count++;
  await page.keyboard.press("ControlOrMeta+s"); metrics.count++;
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  const advancedAfterReload = page.getByRole("button", { name: "Advanced Dev", exact: true });
  if (await advancedAfterReload.getAttribute("aria-pressed") !== "true") await advancedAfterReload.click();
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "catalog.ts", exact: true }).click();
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
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click(); interactions++;
  await chooseProjectTemplate(page, "React + TypeScript"); interactions++;
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click(); interactions++;
  await page.getByRole("button", { name: "Files", exact: true }).click(); interactions++;
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "App.tsx", exact: true }).click(); interactions++;
  const appTab = page.getByRole("group", { name: "Open files" }).getByRole("button", { name: "App.tsx", exact: true });
  await appTab.click(); interactions++;
  const app = page.getByRole("textbox", { name: "Code editor App.tsx" });
  await app.click();
  await app.press("ControlOrMeta+End");
  await app.pressSequentially("\n// editor continuity marker"); interactions++;
  await app.press("ControlOrMeta+End");
  const before = await app.innerText();

  await page.getByRole("group", { name: "Open files" }).getByRole("button", { name: "index.html", exact: true }).click(); interactions++;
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
  await page.goto("/workspace?workspace=playground");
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
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click(); interactions++;
  await chooseProjectTemplate(page, "React + TypeScript"); interactions++;
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click(); interactions++;
  await page.getByRole("button", { name: "Files", exact: true }).click(); interactions++;
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "App.tsx", exact: true }).click(); interactions++;
  const openFiles = page.getByRole("group", { name: "Open files" });
  const tab = openFiles.getByRole("button", { name: "App.tsx", exact: true });
  await expect(tab).toBeVisible();
  await page.getByRole("button", { name: "Close App.tsx" }).click(); interactions++;
  await expect(openFiles.getByRole("button", { name: "index.html", exact: true })).toBeFocused();
  await page.getByRole("button", { name: "Close index.html" }).click(); interactions++;
  await expect(openFiles).toBeFocused();
  await expect(openFiles.getByRole("button")).toHaveCount(0);
  await page.screenshot({ path: "test-results/dx-empty-editor-after.png", fullPage: true });
  await expect(page.getByText("Select a file from Explorer to start editing")).toBeVisible();
  test.info().annotations.push({ type: "usability", description: "After the last tab closes, the editor now shows an explicit empty state while the running preview remains visible." });
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ interactions, elapsedMs: Date.now() - started }) });
});

test("editor tabs support arrow-key navigation", async ({ page }) => {
  await page.goto("/workspace");
  await chooseProjectTemplate(page, "React + TypeScript");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "Files", exact: true }).click();
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "App.tsx", exact: true }).click();
  const openFiles = page.getByRole("group", { name: "Open files" });
  const appTab = openFiles.getByRole("button", { name: "App.tsx", exact: true });
  await appTab.focus();
  await page.keyboard.press("ArrowLeft");
  const htmlTab = openFiles.getByRole("button", { name: "index.html", exact: true });
  await expect(htmlTab).toBeFocused();
  await expect(htmlTab).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowRight");
  await expect(appTab).toBeFocused();
  await expect(appTab).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Home");
  await expect(htmlTab).toBeFocused();
  await page.keyboard.press("End");
  await expect(appTab).toBeFocused();
});

test("opening source files keeps them in one persistent editor tab strip", async ({ page }) => {
  const started = Date.now();
  let interactions = 0;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click(); interactions++;
  await chooseProjectTemplate(page, "React + TypeScript"); interactions++;
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click(); interactions++;
  await page.getByRole("button", { name: "Files", exact: true }).click(); interactions++;
  await page.screenshot({ path: "test-results/editor-tabs-before.png", fullPage: true });
  const explorer = page.getByRole("tree", { name: "Project files" });
  const openFiles = page.getByRole("group", { name: "Open files" });
  for (const name of ["styles.css", "App.tsx"]) {
    await explorer.getByRole("button", { name, exact: true }).click(); interactions++;
  }
  for (const name of ["index.html", "styles.css", "App.tsx"]) await expect(openFiles.getByRole("button", { name, exact: true })).toBeVisible();
  const appTab = openFiles.getByRole("button", { name: "App.tsx", exact: true });
  await expect(appTab).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".cp-editor-pane:visible .cp-editor-surface")).toHaveCount(1);
  await appTab.focus();
  await page.keyboard.press("Alt+Shift+ArrowLeft"); interactions++;
  await expect.poll(() => openFiles.locator(".cp-tab-name").allTextContents()).toEqual(["index.html", "App.tsx", "styles.css"]);
  await page.screenshot({ path: "test-results/editor-tabs-three-files.png", fullPage: true });

  await explorer.getByRole("button", { name: "styles.css", exact: true }).click(); interactions++;
  await expect(openFiles.getByRole("button", { name: "styles.css", exact: true })).toHaveCount(1);
  await expect(page.getByRole("textbox", { name: "Code editor styles.css" })).toBeVisible();
  await appTab.click(); interactions++;
  const appEditor = page.getByRole("textbox", { name: "Code editor App.tsx" });
  await expect(appEditor).toBeVisible();
  await appEditor.click();
  await appEditor.press("ControlOrMeta+End");
  await appEditor.pressSequentially("\n// persistent editor tab marker"); interactions++;
  await expect(appEditor).toContainText("persistent editor tab marker");
  await expect(appTab).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ControlOrMeta+s"); interactions++;
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  const restoredGroup = page.getByRole("group", { name: "Open files" });
  for (const name of ["index.html", "styles.css", "App.tsx"]) await expect(restoredGroup.getByRole("button", { name, exact: true })).toBeVisible();
  await expect(restoredGroup.getByRole("button", { name: "App.tsx", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("textbox", { name: "Code editor App.tsx" })).toContainText("persistent editor tab marker");
  await restoredGroup.getByRole("button", { name: "Close styles.css", exact: true }).click(); interactions++;
  await expect(restoredGroup.getByRole("button", { name: "styles.css", exact: true })).toHaveCount(0);
  await expect(restoredGroup.getByRole("button", { name: "App.tsx", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: "test-results/editor-tabs-restored-after-refresh.png", fullPage: true });
  test.info().annotations.push({ type: "usability", description: "Opened three files through Explorer, reopened an existing file without duplication, switched tabs, edited the active document, and refreshed. Tabs and source returned in the same editor group." });
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ interactions, elapsedMs: Date.now() - started }) });
});

test("deliberate editor splits keep independent files in non-overlapping groups", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  await chooseProjectTemplate(page, "React + TypeScript");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  const editorGroups = page.locator(".cp-editor-pane");
  const groupA = editorGroups.first();
  await groupA.getByRole("button", { name: "Split editor right", exact: true }).click();
  await expect(editorGroups).toHaveCount(2);
  const groupB = editorGroups.last();
  await expect(groupA).toBeVisible();
  await expect(groupB).toBeVisible();
  const a = await groupA.boundingBox();
  const b = await groupB.boundingBox();
  expect(a).not.toBeNull();
  expect(b).not.toBeNull();
  expect(a!.x + a!.width).toBeLessThanOrEqual(b!.x + 2);

  await page.getByRole("button", { name: "Files", exact: true }).click();
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "App.tsx", exact: true }).click();
  await expect(groupB.getByRole("button", { name: "App.tsx", exact: true })).toBeVisible();
  await expect(groupB.getByRole("textbox", { name: "Code editor App.tsx" })).toBeVisible();
  await expect(groupA.getByRole("button", { name: "index.html", exact: true })).toBeVisible();
  await expect(groupA.getByRole("button", { name: "App.tsx", exact: true })).toHaveCount(0);
  await page.screenshot({ path: "test-results/editor-split-independent-groups.png", fullPage: true });
  test.info().annotations.push({ type: "usability", description: "Clicked Split editor right, opened App.tsx from Explorer into the new active group, and confirmed the original group kept index.html without overlap." });
});

test("ten-file web project stays navigable through edit, split, terminal, and refresh", async ({ page }) => {
  const started = Date.now();
  let interactions = 0;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await chooseProjectTemplate(page, "Responsive landing page"); interactions++;
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click(); interactions++;
  await page.getByRole("button", { name: "Files", exact: true }).click(); interactions++;
  const explorer = page.getByRole("tree", { name: "Project files" });
  const firstGroup = page.locator(".cp-editor-pane").first();
  const tabs = firstGroup.getByRole("group", { name: "Open files" });
  const styleTab = tabs.getByRole("button", { name: "styles.css", exact: true });
  const scriptTab = tabs.getByRole("button", { name: "script.js", exact: true });
  await explorer.getByRole("button", { name: "styles.css", exact: true }).click(); interactions++;
  await explorer.getByRole("button", { name: "script.js", exact: true }).click(); interactions++;
  await tabs.getByRole("button", { name: "index.html", exact: true }).click(); interactions++;
  const html = page.getByRole("textbox", { name: "Code editor index.html" });
  await html.click();
  await html.press("ControlOrMeta+End");
  await html.pressSequentially("\n<!-- ten-file continuity marker -->"); interactions++;
  await expect(html).toContainText("ten-file continuity marker");
  await styleTab.click(); interactions++;
  await expect(page.getByRole("textbox", { name: "Code editor styles.css" })).toBeVisible();
  await tabs.getByRole("button", { name: "index.html", exact: true }).click(); interactions++;
  await expect(html).toContainText("ten-file continuity marker");

  const newProjectFiles = [
    "src/alpha/Panel.tsx", "src/alpha/utils.ts", "src/alpha/index.ts",
    "src/beta/Panel.tsx", "src/beta/utils.ts", "src/beta/index.ts",
    "src/shared/long-developer-experience-restoration-example.ts", "src/shared/theme.ts", "src/shared/metadata.json",
  ];
  for (const path of newProjectFiles) {
    await page.getByRole("button", { name: "Explorer actions" }).click();
    await page.getByRole("menuitem", { name: "New File", exact: true }).click();
    const input = page.getByPlaceholder("src/utils.js");
    await input.fill(path);
    await input.press("Enter");
    interactions += 4;
    await expect(page.getByRole("group", { name: "Open files" }).getByRole("button", { name: path, exact: true })).toBeVisible();
  }
  await expect(tabs.locator(".cp-tab")).toHaveCount(12);
  await expect(tabs.getByRole("button", { name: "src/alpha/Panel.tsx", exact: true })).toBeVisible();
  await expect(tabs.getByRole("button", { name: "src/beta/Panel.tsx", exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/editor-tabs-ten-file-project.png", fullPage: true });

  await page.keyboard.press("ControlOrMeta+s"); interactions++;
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await firstGroup.getByRole("button", { name: "Split editor right", exact: true }).click(); interactions++;
  await expect(page.locator(".cp-editor-pane")).toHaveCount(2);
  const secondGroup = page.locator(".cp-editor-pane").last();
  const indexExplorerFile = explorer.getByRole("button", { name: "index.html", exact: true });
  await indexExplorerFile.click(); interactions++;
  await expect(secondGroup.getByRole("button", { name: "index.html", exact: true })).toBeVisible();
  await expect(firstGroup.getByRole("button", { name: "src/shared/metadata.json", exact: true })).toBeVisible();
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Terminal", exact: true }).click(); interactions++;
  await expect(tabs.getByRole("button", { name: "src/shared/metadata.json", exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/editor-tabs-ten-file-terminal.png", fullPage: true });

  await page.reload();
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "Files", exact: true }).click();
  await expect(page.locator(".cp-editor-pane")).toHaveCount(2);
  const restoredFirst = page.locator(".cp-editor-pane").first();
  const restoredSecond = page.locator(".cp-editor-pane").last();
  await expect(restoredFirst.getByRole("group", { name: "Open files" }).getByRole("button", { name: "src/alpha/Panel.tsx", exact: true })).toBeVisible();
  await expect(restoredSecond.getByRole("group", { name: "Open files" }).getByRole("button", { name: "index.html", exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toContainText("ten-file continuity marker");
  await page.screenshot({ path: "test-results/editor-tabs-ten-file-restored.png", fullPage: true });
  test.info().annotations.push({ type: "usability", description: "Created and opened twelve files through Runium controls across nested directories, including duplicate basenames and a long path; switched and edited index.html; created a second group; opened Terminal; refreshed; and verified files, source, and both groups restored." });
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ interactions, elapsedMs: Date.now() - started }) });
});

test("editor tab context actions close, reopen, and move documents between groups", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "Files", exact: true }).click();
  const explorer = page.getByRole("tree", { name: "Project files" });
  for (const name of ["styles.css", "script.js"]) await explorer.getByRole("button", { name, exact: true }).click();
  const first = page.locator(".cp-editor-pane").first();
  const tabs = first.getByRole("group", { name: "Open files" });
  const menu = page.getByRole("menu", { name: "Editor tab actions" });
  await tabs.locator(".cp-tab-item").filter({ hasText: "script.js" }).dragTo(tabs.locator(".cp-tab-item").filter({ hasText: "styles.css" }));
  await expect.poll(() => tabs.locator(".cp-tab-name").allTextContents()).toEqual(["index.html", "script.js", "styles.css"]);
  await tabs.locator(".cp-tab-item").filter({ hasText: "script.js" }).dragTo(tabs.locator(".cp-tab-item").filter({ hasText: "styles.css" }));
  await expect.poll(() => tabs.locator(".cp-tab-name").allTextContents()).toEqual(["index.html", "styles.css", "script.js"]);
  await tabs.getByRole("button", { name: "styles.css", exact: true }).click({ button: "right" });
  await menu.getByRole("menuitem", { name: "Close tabs to the right" }).click();
  await expect(tabs.getByRole("button", { name: "script.js", exact: true })).toHaveCount(0);
  await tabs.getByRole("button", { name: "styles.css", exact: true }).focus();
  await page.keyboard.press("Shift+F10");
  await menu.getByRole("menuitem", { name: "Reopen closed tab" }).click();
  await expect(tabs.getByRole("button", { name: "script.js", exact: true })).toBeVisible();
  await first.getByRole("button", { name: "Split editor right" }).click();
  const second = page.locator(".cp-editor-pane").last();
  await expect(second).toBeVisible();
  await tabs.getByRole("button", { name: "styles.css", exact: true }).click({ button: "right" });
  await menu.getByRole("menuitem", { name: /Move to editor group/ }).first().click();
  await expect(tabs.getByRole("button", { name: "styles.css", exact: true })).toHaveCount(0);
  await expect(second.getByRole("textbox", { name: "Code editor styles.css" })).toBeVisible();
  await second.getByRole("button", { name: "styles.css", exact: true }).click({ button: "right" });
  await menu.getByRole("menuitem", { name: "Close all tabs" }).click();
  await expect(second.getByText("Select a file from Explorer to start editing")).toBeVisible();
  await page.screenshot({ path: "test-results/editor-tab-context-actions.png", fullPage: true });
});

test("keyboard-only developer can edit, save, run, and leave the editor", async ({ page }) => {
  const started = Date.now();
  let keyPresses = 0;
  await page.goto("/workspace");
  const project = page.getByRole("button", { name: "Project Options" });
  keyPresses += await tabTo(page, project);
  await page.keyboard.press("Enter"); keyPresses++;
  const newProject = page.locator(".rn-project-submenu summary").first();
  await expect(newProject).toBeFocused();
  await page.keyboard.press("Tab"); keyPresses++;
  const templatesSummary = page.locator(".rn-project-submenu summary").nth(1);
  await expect(templatesSummary).toBeFocused();
  await page.keyboard.press("Enter"); keyPresses++;
  const template = page.getByRole("combobox", { name: "Create from template" });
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
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+Enter"); keyPresses++;
  await expect(preview.getByRole("heading", { name: "Ideas worth exploring" })).toBeVisible();

  await expect(editor).toContainText("keyboard-only dogfood marker");
  test.info().annotations.push({ type: "usability", description: "Keyboard-only path opens Project Options, uses combobox typeahead and Enter to load the responsive landing template, switches to Advanced Dev, uses Quick Open to find and edit a project file, then saves and runs it. No pointer actions are used after page load." });
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ keyPresses, elapsedMs: Date.now() - started }) });
});

test("project prompt moves focus into the dialog and restores it after Escape", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  const newProject = (await openProjectSubmenu(page, "New project")).getByRole("button", { name: "Web project", exact: true });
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
  await page.goto("/workspace?workspace=playground");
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
