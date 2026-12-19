import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createCodeStudioArtifact } from "../src/components/Utilities/codeStudioArtifact";
import { makeProject } from "../src/components/Utilities/codePlaygroundHelpers";

test("workspace backup can be restored as a separate project", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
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
