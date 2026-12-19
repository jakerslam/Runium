import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createCodeStudioArtifact } from "../src/components/Utilities/codeStudioArtifact";
import { makeProject } from "../src/components/Utilities/codePlaygroundHelpers";

test("workspace backup can be restored as a separate project", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "Project Options" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Back up workspace" }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  const backup = await readFile(path!, "utf8");
  expect(JSON.parse(backup).format).toBe("runium-workspace");
  page.once("dialog", dialog => dialog.accept());
  await page.locator('input[type="file"][accept=".json,application/json"]').setInputFiles({
    name: "backup.json", mimeType: "application/json", buffer: Buffer.from(backup),
  });
  await expect(page.getByRole("combobox", { name: "Select project" }).getByRole("option")).toHaveCount(2);
});

test("authored exercise checks run in the embed", async ({ page }) => {
  const project = makeProject("Exercise", "blank");
  project.files = [
    { id: "source", name: "answer.js", lang: "js", content: "export const answer = 42;" },
    { id: "test", name: "answer.test.js", lang: "js", content: "import { answer } from './answer.js'; test('correct answer', () => assert.equal(answer, 42)); test('wrong answer', () => assert.equal(answer, 0));" },
  ];
  const artifact = { ...createCodeStudioArtifact(project), testFile: "answer.test.js" };
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify(artifact))).toString("base64");
  await page.goto("/embed/code-studio#code=" + encoded);
  await page.getByRole("button", { name: "Run exercise checks" }).click();
  const results = page.getByRole("list", { name: "Exercise results" });
  await expect(results).toContainText("Passed: correct answer");
  await expect(results).toContainText("Failed: wrong answer");
  await results.getByText("Failure details").click();
  await expect(results).toContainText("Expected 0, received 42");
  await expect(page.getByRole("status")).toContainText("1 of 2 checks passed.");
});

test("simple file creation survives switching to advanced and back", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Files", exact: false }).filter({ hasText: /Files/ }).first().click();
  await page.getByRole("textbox", { name: "New path" }).fill("src/helper.js");
  await page.getByRole("button", { name: "New file", exact: true }).click();
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await page.getByRole("button", { name: /Files/ }).first().click();
  await expect(page.getByRole("button", { name: "src/helper.js", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close files" }).click();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
});

test("local project library manages favorites and metadata", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/Saved/).last()).toBeVisible();
  await page.getByRole("link", { name: "Projects", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Project library" })).toBeVisible();
  await page.getByRole("button", { name: "Favorite", exact: true }).click();
  await page.getByRole("combobox", { name: "Filter projects" }).selectOption("favorites");
  await page.getByRole("button", { name: "Details", exact: true }).click();
  await page.getByRole("textbox", { name: "Description" }).fill("Counter example");
  await page.getByRole("textbox", { name: "Collection" }).fill("Examples");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Counter example")).toBeVisible();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Trash", exact: true }).click();
  await page.getByRole("combobox", { name: "Filter projects" }).selectOption("trash");
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await page.getByRole("combobox", { name: "Filter projects" }).selectOption("all");
  await expect(page.getByRole("button", { name: "My Sandbox" })).toBeVisible();
});

test("legacy project collection migrates without losing projects", async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    const request = indexedDB.open("lycium-code-studio", 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      const store = db.createObjectStore("projects");
      db.createObjectStore("snapshots");
      store.put([{ id: "legacy", name: "Legacy project", packages: [],
        files: [{ id: "file", name: "index.html", lang: "html", content: "<h1>Preserved</h1>" }] }], "lycium_code_sandbox_projects_v1");
    };
    request.onsuccess = () => request.result.close();
  });
  await page.goto("/projects");
  await expect(page.getByRole("button", { name: "Legacy project" })).toBeVisible();
  const stored = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("lycium-code-studio", 3);
      request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
    });
    const record = await new Promise<unknown>((resolve, reject) => {
      const request = db.transaction("project-records").objectStore("project-records").get("legacy");
      request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
    });
    db.close(); return record;
  });
  expect(stored).toMatchObject({ id: "legacy", files: [{ content: "<h1>Preserved</h1>" }] });
});

test("custom preview dimensions apply and reset", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Size", { exact: true }).click();
  await page.getByRole("spinbutton", { name: "Width (px)" }).fill("640");
  await page.getByRole("spinbutton", { name: "Height (px)" }).fill("480");
  const frame = page.getByTitle("Runium Preview");
  await expect(frame).toHaveCSS("width", "640px");
  await expect(frame).toHaveCSS("height", "480px");
  await page.getByRole("button", { name: "Reset size" }).click();
  await expect(frame).not.toHaveCSS("height", "480px");
});

test("embedded console forwards debug and unhandled rejections", async ({ page }) => {
  const project = makeProject("Console", "blank");
  project.files = [
    { id: "html", name: "index.html", lang: "html", content: "<main>Console fixture</main>" },
    { id: "js", name: "script.js", lang: "js", content: "console.debug('debug marker'); Promise.reject(new Error('rejection marker'));" },
  ];
  const artifact = createCodeStudioArtifact(project);
  artifact.execution.autoRun = true;
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify(artifact))).toString("base64");
  await page.goto("/embed/code-studio#code=" + encoded);
  await expect(page.getByLabel("Console output")).toContainText("debug marker");
  await expect(page.getByRole("alert")).toContainText("rejection marker");
});

test("layout presets preserve the running preview", async ({ page }) => {
  await page.goto("/");
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await preview.getByRole("button", { name: "+" }).click();
  await expect(preview.getByText("1", { exact: true })).toBeVisible();
  await page.getByLabel("Workspace layout", { exact: true }).selectOption("editors");
  await page.getByLabel("Workspace layout", { exact: true }).selectOption("preview");
  await expect(preview.getByText("1", { exact: true })).toBeVisible();
  await page.getByLabel("Workspace layout", { exact: true }).selectOption("left");
  await expect(preview.getByText("1", { exact: true })).toBeVisible();
});

test("simple editor preferences persist", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.getByRole("region", { name: "Playground settings" });
  await settings.getByLabel("Indent using").selectOption("tabs");
  await settings.getByLabel("Font size").selectOption("16");
  await page.reload();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(settings.getByLabel("Indent using")).toHaveValue("tabs");
  await expect(settings.getByLabel("Font size")).toHaveValue("16");
});

test("switching workspace views preserves the live document", async ({ page }) => {
  await page.goto("/");
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await preview.getByRole("button", { name: "+" }).click();
  await expect(preview.getByText("1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await expect(preview.getByText("1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await expect(preview.getByText("1", { exact: true })).toBeVisible();
});

test("classic scripts share globals in authored order", async ({ page }) => {
  const project = makeProject("Classic scripts", "blank");
  project.previewDocument = "index.html";
  project.files = [
    { id: "html", name: "index.html", lang: "html", content: '<html><head><script src="first.js"></script></head><body><p id="result"></p><script src="second.js"></script></body></html>' },
    { id: "first", name: "first.js", lang: "js", content: 'var sharedValue = "first";' },
    { id: "second", name: "second.js", lang: "js", content: 'document.querySelector("#result").textContent = sharedValue + " second";' },
  ];
  const artifact = createCodeStudioArtifact(project);
  artifact.execution.autoRun = true;
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify(artifact))).toString("base64");
  await page.goto("/embed/code-studio#code=" + encoded);
  await expect(page.frameLocator('iframe[title="Example result"]').getByText("first second")).toBeVisible();
});
