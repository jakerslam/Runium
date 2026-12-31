import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { strToU8, zipSync } from "fflate";
import { clickProjectSubmenuAction } from "./helpers/projectMenu";
import { acceptRuniumDialog, chooseRuniumOption } from "./helpers/runiumSelect";

async function openGit(page: Page) {
  await expect(page.locator(".cm-content").first()).toBeVisible();
  const pro = page.getByRole("button", { name: "Pro Dev", exact: true });
  if (await pro.isVisible() && await pro.getAttribute("aria-pressed") !== "true") await pro.click();
  const panel = page.getByRole("region", { name: "Local Git" });
  const gitView = page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Git", exact: true });
  await expect(gitView).toBeVisible();
  if (await gitView.getAttribute("aria-pressed") !== "true") await gitView.click();
  await expect(panel).toBeVisible();
  return panel;
}
async function stageAll(panel: ReturnType<Page["getByRole"]>) {
  await expect(panel.getByRole("checkbox").first()).toBeVisible();
  for (const checkbox of await panel.getByRole("checkbox").all()) await checkbox.check();
  await panel.getByRole("button", { name: "Stage selected", exact: true }).click();
}
async function commit(panel: ReturnType<Page["getByRole"]>, message: string, identity = false) {
  if (identity) {
    await panel.getByText("Commit identity").click();
    await panel.getByLabel("Author").fill("Durability test");
    await panel.getByLabel("Email").fill("durability@example.invalid");
  }
  await panel.getByLabel("Commit message").fill(message);
  await panel.getByRole("button", { name: "✓ Commit" }).click();
  await expect(panel.getByText(/Committed [a-f0-9]{40} · saved locally/)).toBeVisible();
}
async function exportAndVerify(page: Page, messages: string[]) {
  const panel = page.getByRole("region", { name: "Local Git" });
  await panel.getByLabel("More source control actions").click();
  const downloadPromise = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Export local Git archive" }).click();
  const download = await downloadPromise;
  const directory = mkdtempSync(join(tmpdir(), "runium-native-git-"));
  try {
    const archive = join(directory, "repo.zip");
    await download.saveAs(archive);
    const repository = join(directory, "repository");
    execFileSync("unzip", ["-q", archive, "-d", repository]);
    const git = (...args: string[]) => execFileSync("git", ["-C", repository, ...args], { encoding: "utf8" }).trim();
    expect(git("log", "--format=%s").split("\n")).toEqual(messages);
    expect(git("branch", "--show-current")).toBe("main");
    expect(git("rev-parse", "HEAD")).toMatch(/^[a-f0-9]{40}$/);
    expect(git("show", "HEAD:index.html")).toContain("Budget updated");
    git("checkout-index", "--all");
    expect(git("status", "--porcelain")).toBe("");
    git("fsck", "--full");
  } finally { rmSync(directory, { recursive: true, force: true }); }
}

const trials = Number(process.env.RUNIUM_GIT_TRIALS ?? 1);
for (let trial = 0; trial < trials; trial++) {
  test("acknowledged commits survive immediate reload and native export " + (trial + 1), async ({ page }, testInfo) => {
    await page.addInitScript(() => {
      const phases: unknown[] = [];
      window.addEventListener("runium:git-operation", event => {
        const detail = (event as CustomEvent).detail;
        if (detail.operation === "commit") {
          phases.push(detail);
          sessionStorage.setItem("git-test-phases", JSON.stringify(phases));
        }
      });
    });
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Project Options" }).click();
    await clickProjectSubmenuAction(page, "New project", "Web project");
    await acceptRuniumDialog(page, "Budget durability " + (trial + 1));
    const panel = await openGit(page);
    await panel.getByRole("button", { name: "Initialize local repository" }).click();
    await stageAll(panel);
    await commit(panel, "Baseline", true);
    const editor = page.locator(".cp-editor-pane .cm-content").first();
    await editor.click();
    await editor.press("ControlOrMeta+a");
    await page.keyboard.insertText("<!doctype html><html><body><h1>Budget updated</h1></body></html>");
    await panel.getByRole("button", { name: "Refresh working tree" }).first().click();
    await stageAll(panel);
    await commit(panel, "Budget update");
    // No sleep or persistence polling between the actual success notice and reload.
    await page.reload();
    const restored = await openGit(page);
    await restored.getByRole("button", { name: "Show history" }).click();
    await expect(restored).toContainText("Budget update");
    await expect(restored).toContainText("Baseline");
    await exportAndVerify(page, ["Budget update", "Baseline"]);
    await testInfo.attach("commit-phases", { body: await page.evaluate(() => sessionStorage.getItem("git-test-phases") ?? "[]"), contentType: "application/json" });
  });
}

async function createBaseline(page: Page) {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  await clickProjectSubmenuAction(page, "New project", "Web project");
  await acceptRuniumDialog(page, "Durability fixture");
  const panel = await openGit(page);
  await panel.getByRole("button", { name: "Initialize local repository" }).click();
  await stageAll(panel);
  await commit(panel, "Baseline", true);
  return panel;
}

test("acknowledged history survives closing a tab and reopening in the same profile", async ({ page, context }) => {
  await createBaseline(page);
  const url = page.url();
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto(url);
  const panel = await openGit(reopened);
  await panel.getByRole("button", { name: "Show history" }).click();
  await expect(panel).toContainText("Baseline");
  await reopened.close();
});

test("failed Git transaction never acknowledges a commit or damages the previous one", async ({ page }) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore["put"]>) {
      if (this.transaction.db.name === "runium-git-durable-v1" && this.name === "repositories" &&
          sessionStorage.getItem("fail-git-storage") === "yes")
        throw new DOMException("Storage quota exceeded", "QuotaExceededError");
      return put.apply(this, args);
    };
  });
  const panel = await createBaseline(page);
  const editor = page.locator(".cp-editor-pane .cm-content").first();
  await editor.click(); await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("<h1>Budget updated</h1>");
  await panel.getByRole("button", { name: "Refresh working tree" }).first().click();
  await stageAll(panel);
  await page.evaluate(() => sessionStorage.setItem("fail-git-storage", "yes"));
  await panel.getByLabel("Commit message").fill("Must fail");
  await panel.getByRole("button", { name: "✓ Commit" }).click();
  await expect(panel.getByRole("status")).toContainText("storage is full");
  await page.reload();
  const restored = await openGit(page);
  await restored.getByRole("button", { name: "Show history" }).click();
  await expect(restored).toContainText("Baseline");
  await expect(restored).not.toContainText("Must fail");
});

test("branch refs and distinct history survive reload", async ({ page }) => {
  const panel = await createBaseline(page);
  await panel.getByLabel("New branch").fill("budget");
  await panel.getByRole("button", { name: "Create branch" }).click();
  await expect(panel.getByRole("status")).toContainText("Branch created");
  await chooseRuniumOption(page, panel.getByRole("combobox", { name: "Checkout branch" }), "budget");
  await panel.getByRole("button", { name: "Checkout branch" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /Confirm|Checkout/ }).click();
  await expect(panel.getByRole("status")).toContainText("Checked out budget");
  await page.reload();
  const restored = await openGit(page);
  await expect(restored).toContainText("budget");
  await restored.getByRole("button", { name: "Show history" }).click();
  await expect(restored).toContainText("Baseline");
});

test("stale tabs cannot commit over a newer repository revision", async ({ page, context }) => {
  const panel = await createBaseline(page);
  const other = await context.newPage();
  await other.goto(page.url());
  const stale = await openGit(other);
  await expect(stale.getByRole("button", { name: "Show history" })).toBeVisible();
  await stale.getByText("Commit identity").click();
  await stale.getByLabel("Author").fill("Other tab");
  await stale.getByLabel("Email").fill("other@example.invalid");
  const editor = page.locator(".cp-editor-pane .cm-content").first();
  await editor.click(); await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("<h1>Budget updated</h1>");
  await panel.getByRole("button", { name: "Refresh working tree" }).first().click();
  await stageAll(panel);
  await commit(panel, "Budget update");
  await stale.getByLabel("Commit message").fill("Stale commit");
  await stale.getByRole("button", { name: "✓ Commit" }).click();
  await expect(stale.getByRole("status")).toContainText("Git changed in another tab");
  await other.close();
});

for (const count of (process.env.RUNIUM_GIT_LONG ? [10, 40] : [10])) {
  test("rapid sequence preserves all " + count + " commits", async ({ page }) => {
    test.setTimeout(300_000);
    const panel = await createBaseline(page);
    const editor = page.locator(".cp-editor-pane .cm-content").first();
    for (let index = 2; index <= count; index++) {
      await editor.click(); await editor.press("ControlOrMeta+a");
      await page.keyboard.insertText("<h1>Budget updated " + index + "</h1>");
      await panel.getByRole("button", { name: "Refresh working tree" }).first().click();
      await stageAll(panel);
      await commit(panel, "Update " + index);
    }
    await page.reload();
    await openGit(page);
    await exportAndVerify(page, [...Array.from({ length: count - 1 }, (_, i) => "Update " + (count - i)), "Baseline"]);
  });
}

test("browser process restart restores acknowledged commits", async ({ playwright }, testInfo) => {
  const profile = mkdtempSync(join(tmpdir(), "runium-persistent-profile-"));
  const baseURL = testInfo.project.use.baseURL as string;
  let context = await playwright.chromium.launchPersistentContext(profile, { baseURL, headless: true });
  try {
    const page = context.pages()[0] ?? await context.newPage();
    await createBaseline(page);
    const url = page.url();
    await context.close();
    context = await playwright.chromium.launchPersistentContext(profile, { baseURL, headless: true });
    const reopened = context.pages()[0] ?? await context.newPage();
    await reopened.goto(url);
    const panel = await openGit(reopened);
    await panel.getByRole("button", { name: "Show history" }).click();
    await expect(panel).toContainText("Baseline");
  } finally {
    await context.close();
    rmSync(profile, { recursive: true, force: true });
  }
});

test("incomplete legacy Git storage is preserved instead of reinitialized", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  await clickProjectSubmenuAction(page, "New project", "Web project");
  await acceptRuniumDialog(page, "Legacy recovery fixture");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("lycium.code-studio.active-project.v1"))).toBeTruthy();
  await page.evaluate(async () => {
    const projectId = localStorage.getItem("lycium.code-studio.active-project.v1")!;
    const name = "lycium-git-" + projectId;
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(name + "_files");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction(name + "_files", "readwrite");
        tx.objectStore(name + "_files").put(new Uint8Array([1, 2, 3]), 1);
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    });
  });
  const panel = await openGit(page);
  await panel.getByRole("button", { name: "Initialize local repository" }).click();
  await expect(panel.getByRole("status")).toContainText("Legacy Git data exists");
});

test("existing LightningFS history is migrated without deleting its original storage", async ({ page }) => {
  const directory = mkdtempSync(join(tmpdir(), "runium-legacy-git-"));
  try {
    const git = (...args: string[]) => execFileSync("git", ["-C", directory, ...args], { encoding: "utf8" });
    git("init", "-b", "main");
    git("config", "user.name", "Fixture"); git("config", "user.email", "fixture@example.invalid");
    writeFileSync(join(directory, "index.html"), "<h1>Budget</h1>");
    git("add", "."); git("commit", "-m", "Baseline");
    writeFileSync(join(directory, "index.html"), "<h1>Budget updated</h1>");
    git("add", "."); git("commit", "-m", "Budget update");
    const entries: { path: string; data?: number[] }[] = [];
    const walk = (path: string) => {
      const full = join(directory, path);
      if (statSync(full).isDirectory()) {
        entries.push({ path: "/" + path });
        for (const name of readdirSync(full)) walk(path ? path + "/" + name : name);
      } else entries.push({ path: "/" + path, data: [...readFileSync(full)] });
    };
    for (const name of readdirSync(directory)) walk(name);
    await page.goto("/workspace");
    await expect(page.locator(".cm-content").first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => localStorage.getItem("lycium.code-studio.active-project.v1"))).toBeTruthy();
    await page.evaluate(async entries => {
      // Test fixture for LightningFS 4.6.2's legacy superblock format only.
      const name = "lycium-git-" + localStorage.getItem("lycium.code-studio.active-project.v1");
      const root = new Map<unknown, unknown>();
      const makeDir = (ino: number) => new Map<unknown, unknown>([[0, { mode: 0o777, type: "dir", size: 0, ino, mtimeMs: Date.now() }]]);
      const top = makeDir(0), project = makeDir(1);
      root.set("/", top); top.set("project", project);
      const files: { ino: number; data: Uint8Array }[] = [];
      let ino = 1;
      for (const entry of entries) {
        const parts = entry.path.split("/").filter(Boolean);
        let parent = project;
        for (const part of parts.slice(0, -1)) parent = parent.get(part) as Map<unknown, unknown>;
        const id = ++ino;
        if (!entry.data) parent.set(parts.at(-1), makeDir(id));
        else {
          const data = new Uint8Array(entry.data);
          parent.set(parts.at(-1), new Map([[0, { mode: 0o666, type: "file", size: data.length, ino: id, mtimeMs: Date.now() }]]));
          files.push({ ino: id, data });
        }
      }
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.open(name, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(name + "_files");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result, tx = db.transaction(name + "_files", "readwrite"), store = tx.objectStore(name + "_files");
          store.put(root, "!root");
          for (const file of files) store.put(file.data, file.ino);
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onabort = () => reject(tx.error);
        };
      });
    }, entries);
    const panel = await openGit(page);
    await panel.getByRole("button", { name: "Show history" }).click();
    await expect(panel).toContainText("Budget update");
    await expect(panel).toContainText("Baseline");
    await exportAndVerify(page, ["Budget update", "Baseline"]);
    expect(await page.evaluate(async () => {
      const name = "lycium-git-" + localStorage.getItem("lycium.code-studio.active-project.v1");
      return new Promise<boolean>((resolve, reject) => {
        const request = indexedDB.open(name);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result, tx = db.transaction(name + "_files", "readonly");
          const root = tx.objectStore(name + "_files").get("!root");
          tx.oncomplete = () => { db.close(); resolve(root.result instanceof Map); };
          tx.onabort = () => reject(tx.error);
        };
      });
    })).toBe(true);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

for (const target of ["objects", "refs", "index"] as const) {
  test("failed " + target + " persistence preserves the previous revision", async ({ page }) => {
    await page.addInitScript(() => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore["put"]>) {
        const value = args[0] as { path?: string };
        const target = sessionStorage.getItem("fail-git-path");
        if (this.transaction.db.name === "runium-git-durable-v1" && this.name === "entries" && target &&
            value.path?.startsWith("/project/.git/" + target)) throw new DOMException("Injected storage failure", "QuotaExceededError");
        return put.apply(this, args);
      };
    });
    const panel = await createBaseline(page);
    const editor = page.locator(".cp-editor-pane .cm-content").first();
    await editor.click(); await editor.press("ControlOrMeta+a");
    await page.keyboard.insertText("<h1>Budget updated</h1>");
    await panel.getByRole("button", { name: "Refresh working tree" }).first().click();
    await expect(panel.getByRole("checkbox").first()).toBeVisible();
    if (target === "index") await page.evaluate(() => sessionStorage.setItem("fail-git-path", "index"));
    for (const checkbox of await panel.getByRole("checkbox").all()) await checkbox.check();
    await panel.getByRole("button", { name: "Stage selected", exact: true }).click();
    if (target !== "index") {
      await expect(panel.getByRole("button", { name: "Unstage selected" })).toBeVisible();
      await page.evaluate(value => sessionStorage.setItem("fail-git-path", value), target);
      await panel.getByLabel("Commit message").fill("Must fail");
      await panel.getByRole("button", { name: "✓ Commit" }).click();
    }
    await expect(panel.getByRole("status")).toContainText("storage is full");
    await page.reload();
    const restored = await openGit(page);
    await restored.getByRole("button", { name: "Show history" }).click();
    await expect(restored).toContainText("Baseline");
    await expect(restored).not.toContainText("Must fail");
  });
}

test("acknowledgement waits for a delayed storage transaction", async ({ page }) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore["put"]>) {
      const request = put.apply(this, args);
      if (this.transaction.db.name === "runium-git-durable-v1" && this.name === "repositories" &&
          sessionStorage.getItem("delay-git") === "yes") {
        const until = performance.now() + 250;
        const keepAlive = () => {
          const read = this.get("__test_delay__");
          read.onsuccess = () => { if (performance.now() < until) keepAlive(); else sessionStorage.setItem("delay-complete", "yes"); };
        };
        keepAlive();
      }
      return request;
    };
  });
  const panel = await createBaseline(page);
  const editor = page.locator(".cp-editor-pane .cm-content").first();
  await editor.click(); await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("<h1>Budget updated</h1>");
  await panel.getByRole("button", { name: "Refresh working tree" }).first().click();
  await stageAll(panel);
  await page.evaluate(() => sessionStorage.setItem("delay-git", "yes"));
  await commit(panel, "Budget update");
  expect(await page.evaluate(() => sessionStorage.getItem("delay-complete"))).toBe("yes");
  await page.reload();
  const restored = await openGit(page);
  await restored.getByRole("button", { name: "Show history" }).click();
  await expect(restored).toContainText("Budget update");
});

test("budgeting app works after immediate reload and Git export", async ({ page, context }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  await clickProjectSubmenuAction(page, "New project", "Web project");
  await acceptRuniumDialog(page, "Budget app");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  const files: Record<string, string> = {
    "index.html": '<!doctype html><html><head><link rel="stylesheet" href="style.css"></head><body><h1>Budget</h1><label>Amount <input id="amount" type="number"></label><button id="add">Add expense</button><output id="total">0</output><script src="script.js"></script></body></html>',
    "style.css": "body { font: 16px system-ui; padding: 24px; } output { display: block; color: green; }",
    "script.js": "let total = Number(runiumPreviewStorage.getItem('budget-total') || 0); const output = document.querySelector('#total'); output.textContent = total; document.querySelector('#add').onclick = async () => { const next = total + Number(document.querySelector('#amount').value); await runiumPreviewStorage.setItem('budget-total', String(next)); total = next; output.textContent = total; };",
  };
  const toolbar = page.getByRole("toolbar", { name: "Workspace views" });
  const tree = page.getByRole("tree", { name: "Project files" });
  if (!await tree.isVisible()) await toolbar.getByRole("button", { name: "Files", exact: true }).click();
  for (const [name, content] of Object.entries(files)) {
    await tree.getByRole("button", { name, exact: true }).click();
    const editor = page.locator(".cp-editor-pane .cm-content").first();
    await editor.click(); await editor.press("ControlOrMeta+a"); await page.keyboard.insertText(content);
  }
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const preview = page.locator("iframe").last().contentFrame();
  await expect(preview.getByRole("heading", { name: "Budget" })).toBeVisible();
  await preview.getByLabel("Amount").fill("42");
  await preview.getByRole("button", { name: "Add expense" }).click();
  await expect(preview.locator("output")).toHaveText("42");
  const panel = await openGit(page);
  await panel.getByRole("button", { name: "Initialize local repository" }).click();
  await stageAll(panel); await commit(panel, "Budget app", true);
  await toolbar.getByRole("button", { name: "Files", exact: true }).click();
  await tree.getByRole("button", { name: "index.html", exact: true }).click();
  const editor = page.locator(".cp-editor-pane .cm-content").first();
  await editor.click(); await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText(files["index.html"]!.replace("<h1>Budget</h1>", "<h1>Budget updated</h1>"));
  await toolbar.getByRole("button", { name: "Git", exact: true }).click();
  await panel.getByRole("button", { name: "Refresh working tree" }).first().click();
  await stageAll(panel); await commit(panel, "Budget update", true);
  await page.reload();
  await openGit(page);
  await exportAndVerify(page, ["Budget update", "Budget app"]);
  const url = page.url();
  await page.close();
  const reopened = await context.newPage(); await reopened.goto(url);
  const restored = await openGit(reopened);
  await restored.getByRole("button", { name: "Show history" }).click();
  await expect(restored).toContainText("Budget update");
  await reopened.getByRole("button", { name: "Run", exact: true }).click();
  const restoredPreview = reopened.locator("iframe").last().contentFrame();
  await expect(restoredPreview.getByRole("heading", { name: "Budget updated" })).toBeVisible();
  await restoredPreview.getByLabel("Amount").fill("3");
  await restoredPreview.getByRole("button", { name: "Add expense" }).click();
  await expect(restoredPreview.locator("output")).toHaveText("45");
  await reopened.close();
});

for (const files of [3, 50, 200]) {
  test("local durability benchmark with " + files + " files", async ({ page }, testInfo) => {
    test.skip(!process.env.RUNIUM_GIT_BENCH, "Opt-in local storage benchmark");
    test.setTimeout(300_000);
    await page.addInitScript(() => {
      const events: unknown[] = [];
      window.addEventListener("runium:git-operation", event => {
        const detail = (event as CustomEvent).detail;
        if (detail.operation === "commit") events.push(detail);
      });
      Object.assign(window, { benchmarkEvents: events });
    });
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
    const toolbar = page.getByRole("toolbar", { name: "Workspace views" });
    const entries: Record<string, Uint8Array> = {};
    for (let index = 0; index < files - 3; index++) entries["data/file-" + index + ".txt"] = strToU8("Budget record " + index + "\n" + "x".repeat(1024));
    if (files > 3) {
      if (!await page.getByRole("tree", { name: "Project files" }).isVisible()) await toolbar.getByRole("button", { name: "Files", exact: true }).click();
      await page.getByRole("button", { name: "Explorer actions" }).click();
      await page.getByRole("menuitem", { name: "Import ZIP", exact: true }).click();
      await page.locator('input[type="file"][accept=".zip,application/zip"]').last().setInputFiles({
        name: "benchmark.zip", mimeType: "application/zip", buffer: Buffer.from(zipSync(entries)),
      });
      await expect(page.getByRole("tree", { name: "Project files" })).toContainText("data");
    }
    const panel = await openGit(page);
    await panel.getByRole("button", { name: "Initialize local repository" }).click();
    await stageAll(panel); await commit(panel, "Baseline", true);
    const editor = page.locator(".cp-editor-pane .cm-content").first();
    for (let index = 0; index < 4; index++) {
      await editor.click(); await editor.press("ControlOrMeta+a");
      await page.keyboard.insertText("<h1>Budget updated " + index + "</h1>");
      await panel.getByRole("button", { name: "Refresh working tree" }).first().click();
      await stageAll(panel); await commit(panel, "Update " + index);
    }
    const events = await page.evaluate(() => (window as unknown as { benchmarkEvents: unknown[] }).benchmarkEvents);
    await testInfo.attach("benchmark-" + files, { body: JSON.stringify(events), contentType: "application/json" });
  });
}
