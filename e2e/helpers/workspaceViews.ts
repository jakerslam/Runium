import type { Page } from "@playwright/test";

export async function showWorkspaceFiles(page: Page) {
  const files = page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true });
  if (await files.getAttribute("aria-pressed") !== "true") await files.click();
}
