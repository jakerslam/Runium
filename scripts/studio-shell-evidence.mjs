import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const output = "docs/studio-shell/evidence";
mkdirSync(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const measurements = [];
try {
  if (process.env.RUNIUM_BASELINE_URL) {
    await page.goto(process.env.RUNIUM_BASELINE_URL);
    await page.getByRole("button", { name: "Simple Dev" }).waitFor();
    for (const name of ["Simple Dev", "Advanced Dev", "Vibe Code"]) {
      await page.getByRole("button", { name, exact: true }).click();
      await page.locator(name === "Simple Dev" ? ".cs-playground-bar" : name === "Advanced Dev" ? ".ly-workbench-toolbar" : ".rn-vibe-chat-head").waitFor();
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${output}/before-${name.split(" ")[0].toLowerCase()}.png` });
      measurements.push({ name, baseline: true, ...await page.evaluate(() => {
        const global = document.querySelector(".runium-header");
        const project = document.querySelector(".rn-project-header");
        const toolbar = document.querySelector(".cs-playground-bar, .ly-workbench-toolbar, .rn-vibe-chat-head");
        const buttons = [...(global?.querySelectorAll("button") ?? []), ...(project?.querySelectorAll("button") ?? [])].filter(el => el.getClientRects().length);
        return { header: (global?.getBoundingClientRect().height ?? 0) + (project?.getBoundingClientRect().height ?? 0), toolbar: toolbar?.getBoundingClientRect().height ?? 0, controls: buttons.length, textButtons: buttons.filter(el => el.innerText.trim()).length };
      }) });
    }
  }
  await page.goto(process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:5211");
  await page.getByRole("button", { name: "Simple Dev" }).waitFor();
  for (const [variant, css] of [
    ["labels", "/* Full labels */"],
    ["active", ".rn-mode-switch button {width:32px;justify-content:center;padding:0} .rn-mode-switch button span{display:none} .rn-mode-switch button[aria-pressed=true]{width:112px;gap:5px} .rn-mode-switch button[aria-pressed=true] span{display:inline}"],
    ["icons", ".rn-mode-switch button {width:32px;justify-content:center;padding:0} .rn-mode-switch button span{display:none}"]
  ]) {
    const style = await page.addStyleTag({ content: css });
    await page.screenshot({ path: `${output}/candidate-${variant}.png`, clip: { x: 0, y: 0, width: 1440, height: 100 } });
    await style.evaluate(element => element.remove());
  }
  for (const name of ["Simple Dev", "Advanced Dev", "Vibe Code"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await page.locator(name === "Simple Dev" ? ".cs-playground-bar" : name === "Advanced Dev" ? ".ly-workbench-toolbar" : ".rn-vibe-chat-head").waitFor();
    await page.waitForTimeout(250);
    const key = name.split(" ")[0].toLowerCase();
    await page.screenshot({ path: `${output}/after-${key}.png` });
    measurements.push({ name, width: 1440, ...await page.evaluate(() => ({
      header: document.querySelector(".rn-project-header")?.getBoundingClientRect().height,
      toolbar: document.querySelector(".cs-playground-bar, .ly-workbench-toolbar, .rn-vibe-chat-head")?.getBoundingClientRect().height,
      controls: document.querySelectorAll(".rn-project-header button:not([disabled])").length,
      textButtons: [...document.querySelectorAll(".rn-project-header button")].filter(el => el.getClientRects().length && el.innerText.trim()).length,
      horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
    })) });
  }
  await page.getByRole("button", { name: "More actions" }).click();
  await page.screenshot({ path: `${output}/overflow.png` });
  await page.keyboard.press("Escape");
  await page.getByRole("combobox", { name: "Select project" }).click();
  await page.screenshot({ path: `${output}/project-switcher.png` });
  await page.keyboard.press("Escape");
  for (const width of [320, 390, 480, 768, 1024, 1280, 1920, 2560]) {
    await page.setViewportSize({ width, height: width < 700 ? 700 : 900 });
    await page.screenshot({ path: width === 390 || width === 768 ? `${output}/width-${width}.png` : `/tmp/runium-shell-${width}.png` });
    measurements.push({ width, ...await page.evaluate(() => ({
      header: document.querySelector(".rn-project-header")?.getBoundingClientRect().height,
      horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
    })) });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("combobox", { name: "Editor theme" }).click();
  await page.getByRole("option", { name: "Light", exact: true }).click();
  await page.locator('.cp-ide[data-theme="light"]').waitFor();
  await page.waitForFunction(() => getComputedStyle(document.querySelector(".cm-editor")).backgroundColor === "rgb(255, 255, 255)");
  await page.getByRole("button", { name: "Close settings" }).click();
  await page.screenshot({ path: `${output}/light-theme.png` });
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "Rename project" }).click();
  const name = page.getByRole("dialog", { name: "Rename project" }).getByRole("textbox", { name: "Project name" });
  await name.fill("A very long project name for a responsive development workspace");
  await name.press("Enter");
  await page.getByRole("dialog", { name: "Rename project" }).waitFor({ state: "hidden" });
  await page.keyboard.press("Escape");
  await page.screenshot({ path: `${output}/long-project.png` });
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await page.screenshot({ path: `${output}/stopped.png` });
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await page.evaluate(() => { indexedDB.open = () => { throw new Error("Storage unavailable"); }; });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("alert").filter({ hasText: "Save failed" }).waitFor();
  await page.screenshot({ path: `${output}/save-failed.png` });
  writeFileSync(`${output}/measurements.json`, JSON.stringify(measurements, null, 2) + "\n");
} finally { await browser.close(); }
