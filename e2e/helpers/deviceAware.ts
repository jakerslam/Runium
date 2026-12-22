import { expect, type Page } from "@playwright/test";

/** Enable the documented phone-sized Advanced Dev preference through visible controls. */
export async function allowAdvancedDevOnPhone(page: Page) {
  const advanced = page.getByRole("button", { name: "Advanced Dev", exact: true });
  const modes = ["Simple Dev", "Advanced Dev", "Vibe Code"] as const;
  let activeMode: typeof modes[number] = "Simple Dev";
  for (const name of modes) {
    const modeButton = page.getByRole("button", { name, exact: true });
    if (await modeButton.count() && await modeButton.getAttribute("aria-pressed") === "true") {
      activeMode = name;
      break;
    }
  }
  const simple = page.getByRole("button", { name: "Simple Dev", exact: true });
  if (await simple.getAttribute("aria-pressed") !== "true") await simple.click();
  await page.locator(".cs-playground-bar").getByRole("button", { name: "Settings", exact: true }).click();
  const allowAdvanced = page.getByRole("checkbox", { name: "Allow Advanced Dev on phone-sized screens" });
  await expect(allowAdvanced).toBeVisible();
  if (await allowAdvanced.isChecked() !== true) await allowAdvanced.click();
  await expect(allowAdvanced).toBeChecked();
  await expect(advanced).toBeVisible();
  if (activeMode !== "Simple Dev") await page.getByRole("button", { name: activeMode, exact: true }).click();
}
