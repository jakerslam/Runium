import { test, expect } from "@playwright/test";

test("creates a Python project and executes a scientific workload in the isolated browser runtime", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await expect(page.getByText("Problems", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Project Options" }).click();
  page.once("dialog", dialog => dialog.accept("Python starter"));
  await page.getByRole("button", { name: "New Python project", exact: true }).click();

  const debug = await page.evaluate(() => {
    const studio = (window as Window & { lyciumCodeStudio?: { getProject: () => { id: string; name: string; files: { name: string }[] } | null; listProjects: () => { id: string; name: string; files: string[] }[] } }).lyciumCodeStudio;
    const active = studio?.getProject();
    const selected = document.querySelector<HTMLSelectElement>('select[aria-label="Select project"]');
    return {
      active: active ? { id: active.id, name: active.name, files: active.files.map(file => file.name) } : null,
      projects: studio?.listProjects(),
      selectedProject: selected ? { value: selected.value, label: selected.selectedOptions[0]?.textContent } : null,
      panels: [...document.querySelectorAll("[aria-label]")].map(element => element.getAttribute("aria-label")).filter(label => label && /python|runtime|workbench/i.test(label)),
      body: document.body.innerText.slice(0, 1000)
    };
  });
  console.log("PYTHON_PROJECT_DEBUG", JSON.stringify(debug));

  const panel = page.getByRole("region", { name: "Python project runtime" });
  await expect(panel).toBeVisible();
  const editor = page.locator(".cm-content").first();
  await expect(editor).toContainText("Hello from Runium Python");
  await editor.fill("import numpy as np\nvalues = np.array([1, 2, 3])\nprint('numpy-sum:', int(values.sum()))");
  await panel.getByRole("checkbox", { name: "numpy", exact: true }).check();
  const run = panel.getByRole("button", { name: "Run Python" });
  await expect(run).toBeEnabled({ timeout: 90_000 });
  await run.click();
  await expect(panel.locator("pre")).toContainText("numpy-sum: 6", { timeout: 90_000 });
});
