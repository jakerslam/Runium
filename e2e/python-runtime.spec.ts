import { test, expect } from "@playwright/test";
import { buildPythonCurriculumBenchmarkProgram } from "../src/runtime/pythonCurriculumBenchmarks";

test("creates a Python project and executes a scientific workload in the isolated browser runtime", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/");
  page.setDefaultTimeout(15_000);
  const advancedMode = page.getByRole("button", { name: "Advanced Dev", exact: true });
  await advancedMode.click();
  await expect(advancedMode).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Problems", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Project Options" }).click();
  page.once("dialog", dialog => dialog.accept("Python starter"));
  await page.getByRole("button", { name: "New Python project", exact: true }).click();

  await expect(advancedMode).toHaveAttribute("aria-pressed", "true");

  const panel = page.getByRole("region", { name: "Python project runtime" });
  await expect(panel).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: "editor" })));
  const editor = page.locator('.cm-content[aria-label="Code editor main.py"]:visible').first();
  await expect(editor).toBeVisible();
  await expect(editor).toContainText("Hello from Runium Python");
  await editor.fill("import numpy as np\nvalues = np.array([1, 2, 3])\nprint('numpy-sum:', int(values.sum()))");
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: "python" })));
  await expect(panel).toBeVisible();
  console.log("PYTHON_E2E: selecting NumPy");
  await panel.getByRole("checkbox", { name: "numpy", exact: true }).check();
  console.log("PYTHON_E2E: NumPy selected");
  const run = panel.getByRole("button", { name: "Run Python" });
  console.log("PYTHON_E2E: waiting for kernel readiness");
  await expect(run).toBeEnabled({ timeout: 45_000 });
  console.log("PYTHON_E2E: kernel ready");
  await run.click();
  console.log("PYTHON_E2E: workload started");
  await page.waitForFunction(() => {
    const runtimePanel = document.querySelector('[aria-label="Python project runtime"]');
    return Boolean(runtimePanel?.querySelector("pre") || runtimePanel?.querySelector('[role="alert"]'));
  }, null, { timeout: 120_000 });
  const runtimeError = await panel.getByRole("alert").textContent().catch(() => null);
  if (runtimeError) throw new Error("Python runtime reported: " + runtimeError);
  const output = await panel.locator("pre").textContent();
  expect(output).toContain("numpy-sum: 6");

  await page.evaluate(() => window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: "editor" })));
  await editor.fill("name = input('Name: ')\nprint('input-value:', name)");
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: "python" })));
  await panel.getByLabel("Program input (one line per input() call)").fill("Ada\n");
  await run.click();
  await expect(panel.locator("pre")).toContainText("input-value: Ada", { timeout: 30_000 });

  await panel.getByRole("checkbox", { name: "matplotlib", exact: true }).check();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: "editor" })));
  await editor.fill("import matplotlib.pyplot as plt\nplt.plot([1, 2, 3], [2, 4, 3])\nplt.title('curriculum chart')\nplt.show()");
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: "python" })));
  await run.click();
  await expect(panel.getByRole("img", { name: "Python figure 1" })).toBeVisible({ timeout: 90_000 });

  await page.evaluate(() => window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: "editor" })));
  await editor.fill(buildPythonCurriculumBenchmarkProgram());
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: "python" })));
  await panel.getByLabel("Program input (one line per input() call)").fill("");
  await run.click();
  await expect(panel.locator("pre")).toContainText("python-curriculum-benchmarks: 150 cases, 450 solutions checked", { timeout: 90_000 });
});
