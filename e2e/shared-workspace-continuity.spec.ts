import { expect, test } from "@playwright/test";
import { openSimpleFile } from "./helpers/simpleFile";

test("source, selection and scroll survive all three development views", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    if (window.top !== window || localStorage.getItem("continuity-fixture")) return;
    const files = [
      { id: "entry", name: "index.html", lang: "html", content: "<h1>Continuity preview</h1>" },
      { id: "source", name: "src/source.js", lang: "js", content: Array.from({ length: 400 }, (_, i) => "const line" + i + " = " + i + ";").join("\n") },
    ];
    localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify([{ id: "continuity", name: "Continuity", files, packages: [] }]));
    localStorage.setItem("continuity-fixture", "1");
  });
  await page.goto("/#/studio/continuity");
  const view = (name: string) => page.getByRole("button", { name, exact: true });
  await view("Simple Dev").click();
  await openSimpleFile(page, "src/source.js");
  const editor = page.getByRole("textbox", { name: "Code editor src/source.js" });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.press("Shift+End");
  const selected = await page.evaluate(() => window.getSelection()?.toString());
  expect(selected).toContain("const line0");
  const scroll = page.locator(".cm-scroller:visible").filter({ has: editor });
  // The visible editor owns the scroll container.
  await scroll.evaluate(element => { element.scrollTop = 1600; });
  await expect.poll(() => scroll.evaluate(element => element.scrollTop)).toBeGreaterThan(1000);
  const top = await scroll.evaluate(element => element.scrollTop);
  await view("Pro Dev").click();
  await expect(editor).toBeVisible();
  await view("Vibe Code").click();
  await expect(page.getByRole("textbox", { name: "Message Runium" })).toBeVisible();
  await view("Simple Dev").click();
  await expect(editor).toBeVisible();
  await expect.poll(() => scroll.evaluate(element => element.scrollTop)).toBeGreaterThan(top - 100);
  await editor.focus();
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe(selected);
  await page.keyboard.press("End");
  await page.keyboard.insertText(" // retained");
  await view("Pro Dev").click();
  await expect(editor).toContainText("retained");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  await page.reload();
  await view("Simple Dev").click();
  await openSimpleFile(page, "src/source.js");
  await expect(editor).toContainText("retained");
});

test("repeated view transitions retain one preview and record session resource use", async ({ page, context, browserName }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await expect(page.locator('iframe[title="Runium Preview"]')).toHaveCount(1);
  const cdp = browserName === "chromium" ? await context.newCDPSession(page) : undefined;
  await cdp?.send("Performance.enable");
  const samples: { round: number; heap: number | null; nodes: number | null; listeners: number | null; frames: number; elapsedMs: number }[] = [];
  const start = Date.now();
  for (let round = 0; round < 12; round++) {
    for (const name of ["Simple Dev", "Pro Dev", "Vibe Code"]) {
      await page.getByRole("button", { name, exact: true }).click();
      await expect(page.getByRole("button", { name, exact: true })).toHaveAttribute("aria-pressed", "true");
    }
    await cdp?.send("HeapProfiler.collectGarbage");
    const metrics = cdp ? (await cdp.send("Performance.getMetrics")).metrics : undefined;
    const metric = (name: string) => metrics?.find((item: { name: string; value: number }) => item.name === name)?.value ?? null;
    const frames = await page.locator('iframe[title="Runium Preview"]').count();
    expect(frames).toBe(1);
    samples.push({ round, heap: metric("JSHeapUsedSize"), nodes: metric("Nodes"),
      listeners: metric("JSEventListeners"), frames, elapsedMs: Date.now() - start });
  }
  await testInfo.attach("workspace-session-resources", {
    body: JSON.stringify(samples, null, 2), contentType: "application/json",
  });
  await cdp?.detach();
});

test("acknowledged Git commits and branches survive immediate reload", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  const pro = page.getByRole("button", { name: "Pro Dev", exact: true });
  const toolbar = page.getByRole("toolbar", { name: "Workspace views" });
  const git = page.getByRole("region", { name: "Local Git" });
  const openGit = async () => {
    await expect(pro).toBeVisible();
    if (await pro.getAttribute("aria-pressed") !== "true") await pro.click();
    await expect(pro).toHaveAttribute("aria-pressed", "true");
    if (!await git.isVisible()) {
      const control = toolbar.getByRole("button", { name: "Git", exact: true });
      if (await control.getAttribute("aria-pressed") === "true") {
        await toolbar.getByRole("button", { name: "Files", exact: true }).click();
      }
      await control.click();
    }
    await expect(git).toBeVisible();
  };
  // Reload directly when the acknowledged status is rendered, rather than
  // letting a Playwright polling interval accidentally wait for an idle flush.
  const reloadOnAcknowledgement = async (pattern: string, button: string) => {
    await page.evaluate(({ pattern }) => {
      const observer = new MutationObserver(() => {
        const status = document.querySelector('[aria-label="Local Git"] [role="status"]')?.textContent?.trim() ?? "";
        if (new RegExp(pattern).test(status)) {
          observer.disconnect();
          sessionStorage.setItem("runium-git-durability-ack", status);
          location.reload();
        }
      });
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    }, { pattern });
    await Promise.all([
      page.waitForEvent("framenavigated", { predicate: frame => frame === page.mainFrame() }),
      git.getByRole("button", { name: button, exact: true }).click({ noWaitAfter: true }),
    ]);
    await page.waitForLoadState("domcontentloaded");
    return (await page.evaluate(() => sessionStorage.getItem("runium-git-durability-ack"))) ?? "";
  };
  const commit = async (message: string) => {
    await git.getByLabel("Commit message").fill(message);
    if (!(await git.getByLabel("Author").isVisible())) await git.getByText("Commit identity").click();
    await git.getByLabel("Author").fill("Runium durability test");
    await git.getByLabel("Email").fill("durability@example.invalid");
    const acknowledgement = await reloadOnAcknowledgement("^Committed [a-f0-9]{40} · saved locally\\.$", "✓ Commit");
    const oid = acknowledgement.match(/[a-f0-9]{40}/)?.[0];
    expect(oid).toBeTruthy();
    await openGit();
    await expect(git.getByText("No changes in the working tree.")).toBeVisible();
    await git.getByRole("button", { name: "Show history" }).click();
    await expect(git.getByRole("status")).toContainText(oid!.slice(0, 8) + " " + message);
    return oid!;
  };

  await openGit();
  await git.getByRole("button", { name: "Initialize local repository" }).click();
  await expect(git.getByRole("checkbox").first()).toBeVisible();
  for (const checkbox of await git.getByRole("checkbox").all()) await checkbox.check();
  await git.getByRole("button", { name: "Stage selected", exact: true }).click();
  await expect(git.getByText("Staged", { exact: true })).toHaveCount(3);
  const first = await commit("Durable initial commit");

  const editor = page.getByRole("textbox", { name: "Code editor index.html" });
  await editor.press("ControlOrMeta+End");
  await page.keyboard.insertText("\n<!-- Durable second commit -->");
  await expect(editor).toContainText("Durable second commit");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  await git.getByRole("button", { name: "Refresh working tree" }).first().click();
  await git.getByRole("checkbox", { name: /index.html/ }).check();
  await git.getByRole("button", { name: "Stage selected", exact: true }).click();
  await expect(git.getByText("Staged", { exact: true })).toHaveCount(1);
  const second = await commit("Durable second commit");
  expect(second).not.toBe(first);
  await expect(git.getByRole("status")).toContainText(first.slice(0, 8) + " Durable initial commit");
  await git.getByLabel("New branch").fill("durable-branch");
  await reloadOnAcknowledgement("^Branch created\\.$", "Create branch");
  await openGit();
  await expect(git.getByText("No changes in the working tree.")).toBeVisible();
  await git.getByLabel("Checkout branch").click();
  await expect(page.getByRole("option", { name: "durable-branch", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");

  // Verify the actual exported Git objects and refs, not just the status UI.
  await git.getByLabel("More source control actions").click();
  const pending = page.waitForEvent("download");
  await git.getByRole("button", { name: "Export local Git archive" }).click();
  const download = await pending;
  const { unzipSync, strFromU8 } = await import("fflate");
  const { readFile } = await import("node:fs/promises");
  const archive = await readFile((await download.path())!);
  const entries = unzipSync(archive);
  const archivePath = testInfo.outputPath("durable-git-archive.zip");
  await download.saveAs(archivePath);
  await testInfo.attach("durable-git-archive", { path: archivePath, contentType: "application/zip" });
  expect(strFromU8(entries[".git/refs/heads/main"]!).trim()).toBe(second);
  expect(strFromU8(entries[".git/refs/heads/durable-branch"]!).trim()).toBe(second);
  for (const oid of [first, second]) expect(entries[".git/objects/" + oid.slice(0, 2) + "/" + oid.slice(2)]).toBeDefined();
});
