import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (window.top !== window) return;
    const key = "lycium.code-studio.playground.preferences.v1";
    const preferences = JSON.parse(localStorage.getItem(key) ?? "{}");
    localStorage.setItem(key, JSON.stringify({ ...preferences, advancedOnSmallScreens: true }));
  });
});

async function openTerminal(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const advanced = page.getByRole("button", { name: "Advanced Dev", exact: true });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Terminal", exact: true }).click();
  await expect(page.locator(".cs-terminal")).toBeVisible();
  await expect.poll(async () => (await page.locator(".cs-terminal-host").first().boundingBox())?.height ?? 0).toBeGreaterThan(80);
  await expect(page.locator(".xterm-helper-textarea").first()).toBeAttached();
  await expect(page.locator(".ly-workbench-sidebar-group .cs-terminal")).toHaveCount(0);
}

async function runCommand(page: Page, command: string) {
  const screen = page.locator(".xterm-rows").first();
  const promptsBefore = await screen.evaluate(element => (element.textContent?.match(/My Sandbox:\/ \$ /g) ?? []).length);
  const input = page.locator(".xterm-helper-textarea").first();
  await input.click();
  await page.keyboard.insertText(command);
  await page.keyboard.press("Enter");
  await expect.poll(() => screen.evaluate(element => (element.textContent?.match(/My Sandbox:\/ \$ /g) ?? []).length)).toBeGreaterThan(promptsBefore);
}

test("browser filesystem terminal supports realistic file work, safe multiline paste, sessions and search", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await openTerminal(page);

  await runCommand(page, "mkdir -p app/src");
  await runCommand(page, 'echo "export const greeting = \'こんにちは 👩‍💻\';" > app/src/greeting.js');
  await runCommand(page, "cat app/src/greeting.js");
  const terminalScreen = page.locator(".xterm-rows").first();
  await page.locator(".xterm-helper-textarea").first().click();
  await page.keyboard.press("ArrowUp");
  await expect.poll(async () => (await terminalScreen.innerText()).replace(/\s+/g, " ")).toMatch(/greeting\.js\s*$/);
  await page.keyboard.press("Enter");
  await expect.poll(() => terminalScreen.innerText()).toContain("👩‍💻");
  await page.screenshot({ path: "docs/design/evidence/terminal-realistic-1440.png" });

  // A multiline paste remains one command so pasted text cannot execute a
  // second line as another terminal command.
  const terminalInput = page.locator(".xterm-helper-textarea").first();
  const screen = page.locator(".xterm-rows").first();
  const promptsBeforePaste = await screen.evaluate(element => (element.textContent?.match(/My Sandbox:\/ \$ /g) ?? []).length);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  const copyRow = page.locator(".xterm-rows > div").filter({ hasText: "created app/src" }).first();
  const copyBounds = await copyRow.boundingBox();
  expect(copyBounds).not.toBeNull();
  await page.mouse.move(copyBounds!.x + 3, copyBounds!.y + copyBounds!.height / 2);
  await page.mouse.down();
  await page.mouse.move(copyBounds!.x + Math.min(copyBounds!.width - 2, 180), copyBounds!.y + copyBounds!.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => page.locator(".xterm-selection div").count()).toBeGreaterThan(0);
  await page.keyboard.press("ControlOrMeta+C");
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("created app/src");
  await page.evaluate(async (text) => navigator.clipboard.writeText(text), "echo first line\necho second line > app/src/paste.txt");
  await terminalInput.click();
  await page.keyboard.press("ControlOrMeta+V");
  await expect.poll(async () => (await screen.innerText()).replace(/\s+/g, " ")).toContain("echo first line echo second line > app/src/paste.txt");
  await page.keyboard.press("Enter");
  await expect.poll(() => screen.evaluate(element => (element.textContent?.match(/My Sandbox:\/ \$ /g) ?? []).length)).toBeGreaterThan(promptsBeforePaste);

  const rail = page.getByRole("toolbar", { name: "Workspace views" });
  await rail.getByRole("button", { name: "Files", exact: true }).click();
  await expect.poll(() => page.locator(".ly-workbench-sidebar-group").evaluate(element => element.getBoundingClientRect().width)).toBeLessThan(300);
  const greetingFile = page.getByRole("button", { name: "greeting.js", exact: true });
  await expect(greetingFile).toBeVisible();
  await greetingFile.click();
  await expect(page.getByRole("textbox", { name: "Code editor app/src/greeting.js" })).toContainText("こんにちは 👩‍💻");
  const pasteFile = page.getByRole("button", { name: "paste.txt", exact: true });
  await expect(pasteFile).toBeVisible();
  await pasteFile.click();
  await expect(page.getByRole("textbox", { name: "Code editor app/src/paste.txt" })).toContainText("first line echo second line");

  await rail.getByRole("button", { name: "Terminal", exact: true }).click();
  await page.getByRole("button", { name: "New terminal session" }).click();
  const terminalTabs = page.getByRole("tablist", { name: "Terminal sessions" }).getByRole("tab");
  await expect(terminalTabs).toHaveCount(2);
  await terminalTabs.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(terminalTabs.nth(1)).toBeFocused();
  await page.keyboard.press("Home");
  await expect(terminalTabs.first()).toBeFocused();
  await page.getByRole("button", { name: "Split terminal" }).click();
  await expect(page.locator(".cs-terminal-surface")).toHaveCount(2);

  const terminalHost = page.locator(".cs-terminal-host").first();
  expect(Number(await terminalHost.getAttribute("data-terminal-cols"))).toBeGreaterThan(0);
  const expectTerminalToFit = async () => {
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await expect.poll(() => terminalHost.evaluate(host => {
      const screen = host.querySelector(".xterm-screen");
      if (!screen) return "terminal screen not rendered";
      const style = getComputedStyle(host);
      const available = host.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const remaining = available - screen.getBoundingClientRect().width;
      // FitAddon reserves scrollbar space and rounds down to whole cells.
      return remaining >= -2 && remaining < 32
        ? "fit"
        : `host ${host.clientWidth}px, screen ${screen.getBoundingClientRect().width.toFixed(1)}px, remaining ${remaining.toFixed(1)}px`;
    }), { message: "xterm should refit to its resized terminal host" }).toBe("fit");
  };
  for (let resize = 0; resize < 20; resize++) {
    await page.setViewportSize({ width: 820, height: 900 });
    await expectTerminalToFit();
    await page.setViewportSize({ width: 1440, height: 900 });
    await expectTerminalToFit();
  }

  const searchTrigger = page.getByRole("button", { name: "Search terminal output" }).first();
  await searchTrigger.click();
  const terminalSearch = page.getByRole("searchbox", { name: "Search terminal output" }).first();
  await expect(terminalSearch).toBeFocused();
  await terminalSearch.fill("greeting.js");
  await terminalSearch.press("Escape");
  await expect(terminalSearch).toBeDisabled();
  await expect(page.getByRole("button", { name: "Search terminal output" }).first()).toBeFocused();
  await expect(pageErrors).toEqual([]);
});
