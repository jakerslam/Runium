import { ensureActivityOpen } from "./helpers/activity";
import { expect, test } from "@playwright/test";
import { acceptRuniumDialog, chooseRuniumOption } from "./helpers/runiumSelect";
import { readFile } from "node:fs/promises";
import { clickProjectSubmenuAction, chooseProjectTemplate } from "./helpers/projectMenu";

test("returning developer adds a feature, restructures source, changes dependencies, debugs, recovers history, and reimports the app", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/workspace");
  const preview = page.frameLocator('iframe[title="Runium Preview"]');

  // Establish an app through the visible project and template controls, then return as its maintainer.
  await page.getByRole("button", { name: "Project Options" }).click();
  await clickProjectSubmenuAction(page, "New project", "Web project");
  await acceptRuniumDialog(page, "Course Shelf maintenance");
  await expect(page.getByRole("combobox", { name: "Select project" })).toContainText("Course Shelf maintenance");
  await page.getByRole("button", { name: "Project Options" }).click();
  await chooseProjectTemplate(page, "React + TypeScript");
  await expect(preview.getByRole("heading", { name: "React + TypeScript" })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(preview.getByRole("heading", { name: "React + TypeScript" })).toBeVisible();

  // Dependency changes stay in Runium's package settings flow.
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Packages", exact: true }).click();
  const search = page.getByRole("textbox", { name: "Search npm packages" });
  await search.fill("date-fns");
  await page.getByRole("region", { name: "Dependencies" }).getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByText(/date-fns@/).first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Add version", exact: true }).first().click();
  await expect(page.getByRole("button", { name: /Remove date-fns@/ })).toBeVisible();
  await page.getByRole("button", { name: "History", exact: true }).click();
  const history = page.locator("section[aria-label='Project History']");
  const historyCreation = history.locator(".cp-history-create");
  if (!(await historyCreation.evaluate(element => element.hasAttribute("open")))) await historyCreation.locator("summary").click();
  await history.getByRole("textbox", { name: "New snapshot name" }).fill("Course shelf before maintenance");
  await history.getByRole("button", { name: "Save snapshot" }).click();
  await page.getByRole("tab", { name: "Editor", exact: true }).click();

  const createFile = async (path: string, contents: string) => {
    await ensureActivityOpen(page.getByRole("button", { name: "Files", exact: true }));
    await page.getByRole("button", { name: "Explorer actions" }).click();
    await page.getByRole("menuitem", { name: "New File", exact: true }).click();
    const input = page.getByPlaceholder("src/utils.js");
    await input.fill(path);
    await input.press("Enter");
    const editor = page.getByRole("textbox", { name: `Code editor ${path}` });
    await expect(editor).toBeVisible();
    await editor.fill(contents);
    return editor;
  };

  // Add a filter component under src/components and a separate catalog module under src.
  await createFile("src/catalog.ts", `export const titles = ["Signals", "Systems", "Software"];`);
  await createFile("src/components/BookSearch.tsx", `import { useState } from "react";
import { titles } from "../catalog";

export function BookSearch() {
  const [query, setQuery] = useState("");
  const matches = titles.filter(title => title.toLowerCase().includes(query.toLowerCase()));
  return <section><label>Search courses <input value={query} onChange={event => setQuery(event.target.value)} /></label><ul>{matches.map(title => <li key={title}>{title}</li>)}</ul></section>;
}`);

  const appTab = page.getByRole("button", { name: "App.tsx", exact: true });
  await appTab.click();
  const app = page.getByRole("textbox", { name: "Code editor App.tsx" });
  // Keep one broken import long enough to follow and fix the compiler feedback.
  await app.fill(`import { createRoot } from "react-dom/client";
import { format } from "date-fns";
import { BookSearch } from "./src/components/BookShelf";
function App() { return <main><h1>Course shelf</h1><p>Updated {format(new Date(2024, 0, 1), "yyyy")}</p><BookSearch /></main>; }
createRoot(document.getElementById("root")!).render(<App />);`);
  const problems = page.getByRole("list", { name: "Problem list" });
  await expect(problems).toContainText("BookShelf", { timeout: 20_000 });
  await app.fill(`import { createRoot } from "react-dom/client";
import { format } from "date-fns";
import { BookSearch } from "./src/components/BookSearch";
function App() { return <main><h1>Course shelf</h1><p>Updated {format(new Date(2024, 0, 1), "yyyy")}</p><BookSearch /></main>; }
createRoot(document.getElementById("root")!).render(<App />);`);
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(preview.getByRole("heading", { name: "Course shelf" })).toBeVisible();
  await expect(preview.getByText("Updated 2024", { exact: true })).toBeVisible();
  const filter = preview.getByRole("textbox", { name: "Search courses" });
  await filter.fill("software");
  await expect(preview.getByText("Software", { exact: true })).toBeVisible();
  await expect(preview.getByText("Signals", { exact: true })).toHaveCount(0);
  await expect(problems).toHaveText("No problems found.");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "History", exact: true }).click();
  if (!(await historyCreation.evaluate(element => element.hasAttribute("open")))) await historyCreation.locator("summary").click();
  await history.getByRole("textbox", { name: "New snapshot name" }).fill("Course shelf after maintenance");
  await history.getByRole("button", { name: "Save snapshot" }).click();
  const before = history.locator("article").filter({ hasText: "Course shelf before maintenance" }).first();
  await before.locator(".cp-history-revision-menu > summary").click();
  await before.getByRole("button", { name: "Compare" }).click();
  await expect(before.locator(".cp-snapshot-diff")).toContainText("Changed: App.tsx");

  await page.reload();
  await ensureActivityOpen(page.getByRole("button", { name: "Files", exact: true }));
  const fileTree = page.getByRole("tree", { name: "Project files" });
  await expect(fileTree.getByRole("button", { name: "BookSearch.tsx", exact: true })).toBeVisible();
  await expect(fileTree.getByRole("button", { name: "catalog.ts", exact: true })).toBeVisible();
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Course shelf" })).toBeVisible();
  await page.screenshot({ path: "test-results/dx-maintenance-course-shelf.png", fullPage: true });

  await page.getByRole("button", { name: "Project Options" }).click();
  const backupPromise = page.waitForEvent("download");
  await clickProjectSubmenuAction(page, "Backup and restore", "Back up workspace");
  const backupFile = await backupPromise;
  const backupPath = await backupFile.path();
  expect(backupPath).toBeTruthy();
  const backup = await readFile(backupPath!, "utf8");
  expect(JSON.parse(backup).format).toBe("runium-workspace");
  await clickProjectSubmenuAction(page, "Backup and restore", "Restore workspace");
  await page.locator('input[type="file"][accept=".json,application/json"]').setInputFiles({
    name: "runium-workspace.json", mimeType: "application/json", buffer: Buffer.from(backup),
  });
  await acceptRuniumDialog(page);
  await expect(page.getByText("Imported 2 projects as copies.", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Project options" })).toBeHidden();
  const projectPicker = page.getByRole("combobox", { name: "Select project" });
  await projectPicker.click();
  const options = page.getByRole("option");
  await expect(options.first()).toBeVisible();
  const restoredProjectIndex = (await options.allTextContents()).findIndex(text => text.includes("Course Shelf maintenance"));
  expect(restoredProjectIndex).toBeGreaterThanOrEqual(0);
  await options.nth(restoredProjectIndex).click();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "App.tsx", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor App.tsx" })).toContainText("Course shelf");
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Course shelf" })).toBeVisible();
});
