import { expect, type FrameLocator } from "@playwright/test";

/** Small, explicit acceptance tasks. A missing task remains unverified. */
export async function exerciseCompatibilityTask(repo: string, frame: FrameLocator) {
  if (repo === "taniarascia/mvc") {
    const input = frame.getByPlaceholder("Add todo");
    await input.fill("Runium acceptance task", { timeout: 4000 });
    await frame.getByRole("button", { name: "Submit" }).click();
    await expect(frame.getByText("Runium acceptance task", { exact: true })).toBeVisible({ timeout: 4000 });
    await frame.getByRole("checkbox").check();
    await expect(frame.locator("li s")).toHaveText("Runium acceptance task");
    return "Added and completed a todo";
  }
  if (repo === "vladocar/Minimal-Notes") {
    await frame.getByPlaceholder("insert your note ..").fill("Runium acceptance note", { timeout: 4000 });
    await frame.getByRole("button", { name: "Submit" }).click();
    await expect(frame.getByText("Runium acceptance note", { exact: true })).toBeVisible({ timeout: 4000 });
    return "Added a note";
  }
  return null;
}
