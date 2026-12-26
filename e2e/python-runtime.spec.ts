import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { buildPythonCurriculumBenchmarkProgram } from "../src/runtime/pythonCurriculumBenchmarks";
import { clickProjectSubmenuAction } from "./helpers/projectMenu";

test("runs Python projects, scientific packages, MarketDemand analysis, and curriculum contracts", async ({ page }) => {
  test.setTimeout(360_000);
  const analyzerSource = readFileSync("e2e/fixtures/marketdemand/analyzer.py", "utf8");
  await page.goto("/workspace");
  page.setDefaultTimeout(15_000);
  const advancedMode = page.getByRole("button", { name: "Pro Dev", exact: true });
  await advancedMode.click();
  await expect(advancedMode).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Problems", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Project Options" }).click();
  await clickProjectSubmenuAction(page, "New project", "Python project");
  const newProjectDialog = page.getByRole("dialog", { name: "Enter a value" });
  await expect(newProjectDialog).toBeVisible();
  await newProjectDialog.getByRole("textbox", { name: "Value" }).fill("Python starter");
  await newProjectDialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "Select project" })).toContainText("Python starter");
  if (await advancedMode.getAttribute("aria-pressed") !== "true") await advancedMode.click();
  const pythonActivity = page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Python", exact: true });
  const panel = page.getByRole("region", { name: "Python project runtime" });
  await expect(async () => {
    if (await pythonActivity.getAttribute("aria-pressed") !== "true") await pythonActivity.click();
    await expect(pythonActivity).toHaveAttribute("aria-pressed", "true", { timeout: 1500 });
    await expect(panel).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15000 });
  await panel.locator(".cp-python-packages > summary").click();
  const openPanel = async (type: string) => {
    await page.getByRole("button", { name: "Add panel", exact: true }).click();
    const catalog = page.getByRole("dialog", { name: "Add a workspace panel" });
    await catalog.getByRole("button", { name: new RegExp("^" + type + "\\b", "i") }).click();
  };
  const editor = page.locator('.cm-content[aria-label="Code editor main.py"]:visible').first();
  const replaceEditorContents = async (source: string) => {
    await editor.click();
    await editor.press("ControlOrMeta+A");
    await editor.press("Backspace");
    await expect(editor).toBeEmpty();
    await editor.fill(source);
    await editor.press("ControlOrMeta+Home");
    await expect(editor).toContainText(source.split("\n")[0]);
    await expect(editor).not.toContainText("Hello from Runium Python");
  };
  await openPanel("editor");
  await expect(editor).toBeVisible();
  await expect(editor).toContainText("Hello from Runium Python");
  await replaceEditorContents("import numpy as np\nvalues = np.array([1, 2, 3])\nprint('numpy-sum:', int(values.sum()))");
  await openPanel("python");
  await expect(panel).toBeVisible();
  await panel.getByRole("checkbox", { name: "numpy", exact: true }).check();
  const run = panel.getByRole("button", { name: "Run Python" });
  await expect(run).toBeEnabled({ timeout: 45_000 });
  const firstRunStarted = Date.now();
  await run.click();
  await expect(panel.locator("pre")).toContainText("numpy-sum: 6", { timeout: 120_000 });
  console.log("PYTHON_PERF cold-run-ms=" + (Date.now() - firstRunStarted));

  await openPanel("editor");
  await replaceEditorContents("name = input('Name: ')\nage = input('Age: ')\nprint('input-values:', name, age)");
  await openPanel("python");
  await panel.getByLabel("Program input (one line per input() call)").fill("Zoë 🌱\n42\n");
  await run.click();
  await expect(panel.locator("pre")).toContainText("input-values: Zoë 🌱 42", { timeout: 30_000 });

  await panel.getByRole("checkbox", { name: "matplotlib", exact: true }).check();
  await openPanel("editor");
  await replaceEditorContents("import matplotlib.pyplot as plt\nfig, ax = plt.subplots()\nax.plot([1, 2, 3], [2, 4, 3])\nax.set_title('curriculum chart')\nfig2, ax2 = plt.subplots()\nax2.bar([1, 2], [3, 4])\nax2.set_title('second chart')\nplt.show()");
  await openPanel("python");
  const plotStarted = Date.now();
  await run.click();
  await expect(panel.getByRole("img", { name: "Python figure 1" })).toBeVisible({ timeout: 90_000 });
  await expect(panel.getByRole("img", { name: "Python figure 2" })).toBeVisible({ timeout: 90_000 });
  console.log("PYTHON_PERF warm-plot-ms=" + (Date.now() - plotStarted));

  await openPanel("editor");
  await replaceEditorContents(buildPythonCurriculumBenchmarkProgram());
  await openPanel("python");
  await panel.getByLabel("Program input (one line per input() call)").fill("");
  await run.click();
  await expect(panel.locator("pre")).toContainText("python-curriculum-benchmarks: 150 cases, 450 solutions checked", { timeout: 90_000 });

  await panel.getByRole("checkbox", { name: "pandas", exact: true }).check();
  const marketDemandProgram = [
    "exec(" + JSON.stringify(analyzerSource) + ")",
    "business_data = [{'name': 'Alpha', 'city': 'Salt Lake City', 'revenue': 0}, {'name': 'Beta', 'city': 'Salt Lake City', 'revenue': 0}]",
    "population_data = {'Salt Lake City': {'population': 1000, 'avg_income': 60000}}",
    "filters = {'industry': 'coffee', 'cities': ['Salt Lake City']}",
    "industry_params = {'ideal_ppb': 10, 'spend_per_capita': 100, 'tam_weight': 0.5}",
    "result = analyze_market(business_data, population_data, filters, industry_params, USE_DYNAMIC_SPC=False)",
    "assert int(result['tam']) == 100000",
    "assert result['businesses'] == 2",
    "assert result['stats_dif']['count'] == 2",
    "print('marketdemand-offline:', int(result['tam']), result['businesses'], result['stats_dif']['count'])",
  ].join("\n");
  await openPanel("editor");
  await replaceEditorContents(marketDemandProgram);
  await openPanel("python");
  const marketStarted = Date.now();
  await run.click();
  await expect(panel.locator("pre")).toContainText("marketdemand-offline: 100000 2 2", { timeout: 90_000 });
  console.log("PYTHON_PERF marketdemand-pandas-ms=" + (Date.now() - marketStarted));

  for (const name of ["scipy", "sympy", "networkx", "pillow"]) {
    await panel.getByRole("checkbox", { name, exact: true }).check();
  }
  const scienceProgram = [
    "import pandas as pd",
    "from scipy.linalg import norm",
    "import sympy as sp",
    "import networkx as nx",
    "from PIL import Image",
    "data = pd.DataFrame({'group': ['A', 'A', 'B'], 'value': [2, 4, 7]})",
    "x = sp.symbols('x')",
    "distance = nx.shortest_path_length(nx.path_graph(4), 0, 3)",
    "pixel = Image.new('RGB', (1, 1), (4, 5, 6)).getpixel((0, 0))",
    "print('science-packages:', int(data.groupby('group')['value'].sum()['A']), int(round(norm([3, 4]))), len(sp.solve(x ** 2 - 1, x)), distance, pixel)",
  ].join("\n");
  await openPanel("editor");
  await replaceEditorContents(scienceProgram);
  await openPanel("python");
  const scienceStarted = Date.now();
  await run.click();
  await expect(panel.locator("pre")).toContainText("science-packages: 6 5 2 3 (4, 5, 6)", { timeout: 120_000 });
  console.log("PYTHON_PERF scientific-package-group-ms=" + (Date.now() - scienceStarted));

  await panel.getByRole("checkbox", { name: "scikit-learn", exact: true }).check();
  await openPanel("editor");
  await replaceEditorContents("from sklearn.linear_model import LinearRegression\nmodel = LinearRegression().fit([[0], [1], [2]], [1, 3, 5])\nprint('scikit-learn-prediction:', round(model.predict([[3]])[0]))");
  await openPanel("python");
  const sklearnStarted = Date.now();
  await run.click();
  await expect(panel.locator("pre")).toContainText("scikit-learn-prediction: 7", { timeout: 120_000 });
  console.log("PYTHON_PERF scikit-learn-ms=" + (Date.now() - sklearnStarted));

  await openPanel("editor");
  await replaceEditorContents("while True:\n    pass");
  await openPanel("python");
  await run.click();
  const cancel = panel.getByRole("button", { name: "Cancel" });
  await expect(cancel).toBeEnabled();
  await cancel.click();
  await expect(panel.getByRole("alert")).toContainText("Execution cancelled", { timeout: 30_000 });
  await expect(run).toBeEnabled({ timeout: 60_000 });
});
