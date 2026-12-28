import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

// Run against the Vite development server. The disposable browser profile and
// agent credentials are held in memory and are never written to evidence.
const output = "docs/quality/evidence/agent-collaboration";
const browser = await chromium.launch();
await mkdir(output, { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "light" });
  await page.goto(process.env.RUNIUM_CAPTURE_URL ?? "http://127.0.0.1:5289/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  const menu = page.getByRole("region", { name: "Project options" });
  const submenu = menu.locator(".rn-project-submenu").filter({ hasText: "New project" });
  await submenu.locator("summary").click();
  await submenu.getByRole("button", { name: "Web project", exact: true }).click();
  const prompt = page.getByRole("dialog").last();
  await prompt.getByRole("textbox", { name: "Value" }).fill("Collaboration workspace");
  await prompt.getByRole("button").last().click();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.getByRole("button", { name: "Agent access" }).click();
  const dialog = page.getByRole("dialog", { name: "Project agents" });
  const credentials = [];
  for (const name of ["Dot", "Dash"]) {
    await dialog.getByRole("button", { name: "Associate agent" }).click();
    await dialog.getByLabel("Agent name").fill(name);
    for (const permission of ["Retrieve instructions", "Acknowledge instructions", "Report activity", "Publish conversation responses"])
      await dialog.getByLabel(permission).check();
    await dialog.getByRole("button", { name: "Associate agent" }).click();
    credentials.push(await dialog.getByLabel("Agent credential").inputValue());
    await dialog.getByRole("button", { name: "Dismiss credential" }).click();
  }
  await dialog.getByRole("button", { name: /Dot/ }).click();
  await dialog.getByLabel("Leave an instruction").fill("Review the project navigation changes and report the result.");
  await dialog.getByRole("button", { name: "Save instruction" }).click();
  await dialog.getByText("Instruction saved.", { exact: false }).waitFor();
  await page.evaluate(async token => {
    const { agentCollaboration: collaboration } = await import("/src/runtime/agentCollaboration.ts");
    const projectId = localStorage.getItem("lycium.code-studio.active-project.v1");
    const auth = await collaboration.authenticate(projectId, token);
    const connection = await collaboration.connectAuthorized(auth);
    const instructions = await collaboration.retrieveInstructions(auth, connection.id);
    await collaboration.acknowledgeInstruction(auth, connection.id, instructions[0].id);
    await collaboration.publishActivity(auth, connection.id, {
      kind: "progress", summary: "Reviewing navigation behavior in the workspace."
    });
  }, credentials[0]);
  await dialog.getByText("Reviewing navigation behavior in the workspace.").waitFor();
  await page.emulateMedia({ colorScheme: "light" });
  await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
  await page.screenshot({ path: output + "/agents-light.png" });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
  await page.screenshot({ path: output + "/agents-dark.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
  await page.screenshot({ path: output + "/agents-narrow.png" });
} finally {
  await browser.close();
}
