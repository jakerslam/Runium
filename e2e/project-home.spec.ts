import { dismissHomeInvitation } from "./helpers/homeInvitation";
import { test, expect, type Page } from "@playwright/test";

async function seed(page: Page) {
  await page.addInitScript(() => {
    const projects = ["Portfolio", "Python tool", "React app"].map((name, i) => ({
      id: "fixture-" + i, name, packages: i === 2 ? ["react"] : [],
      files: [{ id: "file-" + i, name: i === 1 ? "main.py" : i === 2 ? "app.tsx" : "index.html", lang: i === 0 ? "html" : "js", content: i === 1 ? "print('hello')" : "<h1>Hello</h1>" }],
    }));
    if (!localStorage.getItem("lycium_code_sandbox_projects_v1") && !localStorage.getItem("home-fixture-seeded")) {
      localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify(projects));
      localStorage.setItem("home-fixture-seeded", "1");
    }
  });
}
test("library organizes, searches, switches layouts, and restores trash", async ({ page }) => {
  await seed(page);
  await page.goto("/#/home/library");
  await expect(page.getByRole("button", { name: "Open Portfolio" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search projects" }).fill("Python");
  await expect(page.getByRole("button", { name: "Open Portfolio" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open Python tool" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search projects" }).fill("");
  await page.getByRole("button", { name: "List view" }).click();
  await page.reload();
  await dismissHomeInvitation(page);
  await expect(page.getByRole("button", { name: "List view" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Actions for Portfolio" }).click();
  await page.getByRole("button", { name: "Add to favorites" }).click();
  await page.getByRole("button", { name: "Favorites" }).click();
  await expect(page.getByRole("button", { name: "Open Portfolio" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open React app" })).toHaveCount(0);
  await page.getByRole("button", { name: "Actions for Portfolio" }).click();
  await page.getByRole("button", { name: "Move to Trash" }).click();
  await page.getByRole("button", { name: "Move to Trash", exact: true }).last().click();
  await page.getByRole("button", { name: "Trash", exact: true }).click();
  await page.getByRole("button", { name: "Actions for Portfolio" }).click();
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await page.getByRole("button", { name: "Projects", exact: true }).click();
  await expect(page.getByRole("button", { name: "Open Portfolio" })).toBeVisible();
});
test("create and reopen project from Home", async ({ page }) => {
  await page.goto("/#/home/overview");
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "New project", exact: true }).click();
  await page.getByLabel("Project name").fill("Python example");
  await page.getByLabel("Starting template").selectOption("python");
  await page.getByRole("button", { name: "Create project", exact: true }).last().click();
  await expect(page).toHaveURL(/#\/studio\//);
  await page.getByRole("link", { name: "Runium", exact: true }).click();
  await expect(page.getByRole("button", { name: "Open Python example" })).toBeVisible();
  await page.getByRole("button", { name: "Open Python example" }).click();
  await expect(page).toHaveURL(/#\/studio\//);
});
test("mobile navigation and library remain usable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page);
  await page.goto("/#/home/library");
  await expect(page.getByRole("button", { name: "Open Portfolio" })).toBeVisible();
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Templates", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
test("folders, archive, duplication and source export preserve project contents", async ({ page }) => {
  await seed(page);
  await page.goto("/#/home/library");
  await page.getByRole("button", { name: "Actions for Python tool" }).click();
  await page.getByRole("button", { name: "Move to folder" }).click();
  await page.getByRole("textbox").last().fill("Tools");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.locator(".home-filter-disclosure summary").click();
  await page.getByLabel("Filter folder").selectOption("Tools");
  await page.locator(".home-filter-disclosure summary").click();
  await expect(page.getByRole("button", { name: "Open Portfolio" })).toHaveCount(0);
  await page.getByRole("button", { name: "Actions for Python tool" }).click();
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await page.getByRole("button", { name: "Archived" }).click();
  await page.getByRole("button", { name: "Actions for Python tool" }).click();
  await page.getByRole("button", { name: "Unarchive" }).click();
  await page.getByRole("button", { name: "Projects", exact: true }).click();
  await page.getByRole("button", { name: "Actions for Python tool" }).click();
  await page.getByRole("button", { name: "Duplicate" }).click();
  await page.locator(".home-filter-disclosure summary").click();
  await page.getByLabel("Filter folder").selectOption("");
  await page.locator(".home-filter-disclosure summary").click();
  await expect(page.getByRole("button", { name: "Open Python tool (Copy)" })).toBeVisible();
  await page.getByRole("button", { name: "Actions for Python tool (Copy)" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /Export backup/ }).click();
  const file = await (await download).path();
  const { readFile } = await import("node:fs/promises");
  const backup = JSON.parse(await readFile(file!, "utf8"));
  expect(backup.projects[0].files[0].content).toBe("print('hello')");
});
test("storage failures surface without opening or deleting a project", async ({ page }) => {
  await seed(page);
  await page.goto("/#/home/library");
  await expect(page.getByRole("button", { name: "Open Portfolio" })).toBeVisible();
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === "runium:library:metadata:v1") throw new DOMException("Full", "QuotaExceededError");
      return original.call(this, key, value);
    };
  });
  await page.getByRole("button", { name: "Open Portfolio" }).click();
  await expect(page.getByRole("alert")).toContainText("Could not save library details");
  await expect(page.getByRole("button", { name: "Open Portfolio" })).toBeVisible();
});

test("project actions stay reachable on short screens and restore keyboard focus", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await seed(page);
  await page.goto("/#/home/library");
  const trigger = page.getByRole("button", { name: "Actions for Portfolio" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const group = page.getByRole("group", { name: "Actions for Portfolio" });
  await expect(group.getByRole("button", { name: "Open in Studio" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(group.getByRole("button", { name: "Move to Trash" })).toBeFocused();
  const bounds = await group.boundingBox();
  expect(bounds!.y).toBeGreaterThanOrEqual(0);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(480);
  await page.keyboard.press("Escape");
  await expect(group).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("empty search can be cleared and trash ignores library filters", async ({ page }) => {
  await seed(page);
  await page.goto("/#/home/library");
  await page.getByRole("searchbox", { name: "Search projects" }).fill("not a project");
  await expect(page.getByRole("heading", { name: "No matching projects" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByRole("button", { name: "Open Portfolio" })).toBeVisible();
  await page.getByRole("button", { name: "Actions for Portfolio" }).click();
  await page.getByRole("button", { name: "Move to Trash" }).click();
  await page.getByRole("button", { name: "Move to Trash", exact: true }).last().click();
  await page.getByRole("searchbox", { name: "Search projects" }).fill("not a project");
  await page.getByRole("button", { name: "Trash", exact: true }).click();
  await expect(page.getByRole("button", { name: "Actions for Portfolio" })).toBeVisible();
});
