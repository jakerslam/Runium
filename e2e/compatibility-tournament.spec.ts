import { test } from "@playwright/test";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { unzipSync, strFromU8 } from "fflate";
import { openSimpleFile } from "./helpers/simpleFile";
import { exerciseCompatibilityTask } from "./helpers/compatibilityActions";

type Entry = { repo: string; sha: string; license: string; tags: string[] };
const corpus: Entry[] = JSON.parse(await readFile("docs/quality/compatibility-corpus.json", "utf8"));
const directory = process.env.RUNIUM_COMPAT_CORPUS_PATH;
const output = process.env.RUNIUM_COMPAT_RESULTS_PATH || "test-results/compatibility";
test.skip(!directory, "Fetch the pinned corpus and set RUNIUM_COMPAT_CORPUS_PATH to run.");
test.describe.configure({ mode: "parallel" });
test.setTimeout(120_000);

for (const entry of corpus) {
  test("compatibility replay " + entry.repo, async ({ page }) => {
    page.setDefaultTimeout(8_000);
    const started = Date.now();
    const interactions = { clicks: 0, inputs: 0, keydowns: 0 };
    await page.exposeFunction("recordCompatibilityInteraction", (kind: keyof typeof interactions) => {
      if (Object.hasOwn(interactions, kind)) interactions[kind]++;
    });
    await page.addInitScript(() => {
      for (const [event, kind] of [["click", "clicks"], ["input", "inputs"], ["keydown", "keydowns"]]) {
        document.addEventListener(event, () => {
          void (window as unknown as { recordCompatibilityInteraction: (kind: string) => Promise<void> })
            .recordCompatibilityInteraction(kind).catch(() => {});
        }, true);
      }
    });
    const result: Record<string, unknown> = { ...entry, steps: {}, blockedRequests: [] };
    const steps = result.steps as Record<string, unknown>;
    const blocked = result.blockedRequests as string[];
    // The corpus is untrusted. Record external dependencies without contacting
    // third party services or sending project data to them.
    await page.context().route("**/*", async route => {
      const url = new URL(route.request().url());
      if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || ["data:", "blob:"].includes(url.protocol)) {
        await route.continue();
      } else {
        blocked.push(url.origin);
        await route.abort();
      }
    });
    try {
      await page.goto("/workspace");
      await page.getByRole("button", { name: "Project Options" }).click();
      const chooser = page.waitForEvent("filechooser");
      await page.getByRole("button", { name: "Import project" }).click();
      await (await chooser).setFiles(resolve(directory!, entry.repo.replace("/", "--") + ".zip"));
      const projectName = entry.repo.replace("/", "--");
      await page.getByRole("combobox", { name: "Select project" }).filter({ hasText: projectName }).waitFor({ timeout: 30_000 });
      steps.import = "visible in project selector";
      await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
      const layout = page.getByRole("button", { name: /^Workspace layout:/ });
      if (await layout.isVisible()) {
        await layout.click();
        await page.getByRole("menuitemradio", { name: "Classic", exact: true }).click();
      }
      const run = page.getByRole("button", { name: "Run", exact: true });
      await run.click();
      const frame = page.frameLocator('iframe[title="Runium Preview"]');
      // A visible frame may still belong to the previous project while a build
      // is in flight. Only a marker from the edited source verifies identity.
      steps.previewIdentity = "unverified until a source marker is rendered";
      try {
        await frame.locator("body").waitFor({ timeout: 15_000 });
        steps.preview = { bodyText: (await frame.locator("body").innerText()).slice(0, 500) };
      } catch (error) { steps.preview = String(error).slice(0, 400); }
      const consoleButton = page.getByRole("button", { name: "Console", exact: true }).first();
      if (await consoleButton.isVisible()) {
        await consoleButton.click();
        const log = page.getByRole("log", { name: "Preview console messages" });
        if (await log.isVisible()) steps.console = (await log.innerText()).slice(0, 1500);
        await consoleButton.click();
      }
      const previewSurface = page.getByRole("navigation", { name: "Simple Dev surfaces" }).getByRole("button", { name: "Preview", exact: true });
      if (await previewSurface.isVisible()) await previewSurface.click();
      try {
        const task = await exerciseCompatibilityTask(entry.repo, frame);
        steps.functionality = task ? { status: "observed", task } : { status: "unverified", reason: "No application-specific task defined" };
      } catch (error) {
        steps.functionality = { status: "failed", error: String(error).slice(0, 500) };
      }
      const original = await readFile(resolve(directory!, entry.repo.replace("/", "--") + ".zip"));
      const rootIndex = unzipSync(original, { filter: file => file.name === "index.html" });
      if (rootIndex["index.html"]) {
        try {
          const editorTab = page.getByRole("navigation", { name: "Simple Dev surfaces" }).getByRole("button", { name: "Editor" });
          if (await editorTab.isVisible()) await editorTab.click();
          await openSimpleFile(page, "index.html");
          const editor = page.getByRole("textbox", { name: "Code editor index.html", exact: true });
          const source = strFromU8(rootIndex["index.html"]);
          const markerText = "Runium replay " + entry.repo.replace("/", "--");
          const marker = `<p id="runium-compatibility-replay">${markerText}</p>`;
          await editor.fill(/<\/body>/i.test(source)
            ? source.replace(/<\/body>/i, marker + "\n</body>")
            : source + "\n" + marker + "\n");
          await page.keyboard.press("ControlOrMeta+s");
          await page.locator('[data-save-state="saved"]').waitFor({ timeout: 20_000 });
          steps.edit = "root index.html edited through the editor";
          await run.click();
          const previewTab = page.getByRole("navigation", { name: "Simple Dev surfaces" }).getByRole("button", { name: "Preview", exact: true });
          if (await previewTab.isVisible()) await previewTab.click();
          await frame.getByText(markerText, { exact: true }).waitFor({ timeout: 12_000 });
          steps.editedPreview = "visible";
          steps.previewIdentity = "verified with edited source marker";
        } catch (error) { steps.editError = String(error).slice(0, 500); }
      } else steps.edit = "no root index.html; manual entry selection needed";
      await page.getByRole("button", { name: "Project Options" }).click();
      const menu = page.getByRole("region", { name: "Project options" });
      const exportMenu = menu.locator(".rn-project-submenu").filter({ hasText: "Export" });
      const summary = exportMenu.locator("summary");
      if (!await exportMenu.evaluate(el => (el as HTMLDetailsElement).open)) await summary.click();
      const download = page.waitForEvent("download", { timeout: 120_000 });
      await exportMenu.getByRole("button", { name: "Source ZIP", exact: true }).click();
      const confirmation = page.getByRole("button", { name: "Export source ZIP", exact: true });
      if (await confirmation.isVisible() || await confirmation.waitFor({ state: "visible", timeout: 1500 }).then(() => true, () => false)) {
        await confirmation.click();
        steps.exportExclusions = "confirmed secret path exclusions";
      }
      const path = await (await download).path();
      const entries = unzipSync(await readFile(path!));
      const sourceEntries = unzipSync(original);
      const missing = Object.keys(sourceEntries).filter(name => !entries[name]);
      const changed = Object.keys(sourceEntries).filter(name => entries[name] &&
        !Buffer.from(sourceEntries[name]).equals(Buffer.from(entries[name])));
      steps.export = { files: Object.keys(entries).length, htmlFiles: Object.keys(entries).filter(name => /\.html?$/i.test(name)).length,
        missing: missing.length, changed: changed.length, missingExamples: missing.slice(0, 10),
        changedExamples: changed.slice(0, 10),
        containsEdit: Boolean(entries["index.html"] && strFromU8(entries["index.html"]).includes("runium-compatibility-replay")) };
      await page.reload();
      await page.getByRole("combobox", { name: "Select project" }).filter({ hasText: projectName }).waitFor({ timeout: 20_000 });
      steps.reload = "project still selected";
      if (steps.editedPreview === "visible") {
        try {
          await page.getByRole("button", { name: "Run", exact: true }).click();
          await page.frameLocator('iframe[title="Runium Preview"]').locator("#runium-compatibility-replay").waitFor({ timeout: 12000 });
          steps.reloadSource = "edited source rendered after reload";
        } catch (error) { steps.reloadSource = String(error).slice(0, 400); }
      }
    } catch (error) {
      result.error = String(error).slice(0, 1000);
    } finally {
      result.blockedRequests = [...new Set(blocked)];
      result.interactions = interactions;
      result.elapsedMs = Date.now() - started;
      await mkdir(output, { recursive: true });
      await writeFile(resolve(output, entry.repo.replace("/", "--") + ".json"), JSON.stringify(result, null, 2) + "\n");
    }
  });
}
