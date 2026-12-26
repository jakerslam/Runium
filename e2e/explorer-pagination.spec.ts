import { expect, test } from "@playwright/test";

test("large folders remain navigable through Explorer pages", async ({ page }) => {
  await page.addInitScript(() => {
    const files = Array.from({ length: 400 }, (_, index) => ({
      id: "file-" + index, name: "file-" + String(index).padStart(3, "0") + ".ts",
      lang: "js", content: "export const value = " + index + ";"
    }));
    localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify([
      { id: "large-project", name: "Large project", packages: [], files }
    ]));
    localStorage.setItem("lycium.code-studio.active-project.v1", "large-project");
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  const tree = page.getByRole("tree", { name: "Project files" });
  await expect(tree.getByRole("button", { name: "file-000.ts", exact: true })).toBeVisible();
  await expect(tree.getByRole("button", { name: "file-399.ts", exact: true })).toHaveCount(0);
  await tree.getByRole("button", { name: "Next files" }).click();
  await expect(tree.getByRole("button", { name: "file-150.ts", exact: true })).toBeVisible();
  await tree.getByRole("button", { name: "Next files" }).click();
  await tree.getByRole("button", { name: "file-399.ts", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor file-399.ts" })).toBeVisible();
  await tree.getByRole("button", { name: "Previous files" }).click();
  await expect(tree.getByRole("button", { name: "file-150.ts", exact: true })).toBeVisible();
});
