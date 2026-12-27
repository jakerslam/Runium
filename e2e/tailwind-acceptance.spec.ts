import { expect, test } from "@playwright/test";
import { openPlaygroundSettings } from "./helpers/projectMenu";
import { chooseRuniumOption } from "./helpers/runiumSelect";

test("Tailwind Play CDN transforms configured utilities in preview and export", async ({ page }) => {
  await page.goto("/workspace");
  const documents = await page.evaluate(async () => {
    const [{ makeProject, buildSandboxedSrcDoc }, { buildPlaygroundExport }] = await Promise.all([
      import("/src/components/Utilities/codePlaygroundHelpers.ts"),
      import("/src/components/Utilities/playgroundExport.ts"),
    ]);
    const project = makeProject("Tailwind acceptance", "blank");
    project.tailwind = true;
    project.playground = {
      html: "html", css: "css", javascript: "javascript", title: "Tailwind acceptance", language: "en",
      htmlClass: "", bodyClass: "", viewport: true, resources: [], head: "",
      tailwindConfig: { theme: { extend: { colors: { runiumbrand: "#123456" } } } },
    };
    project.files = [{ id: "html", name: "index.html", lang: "html", content: '<main id="target" class="hidden sm:block w-[173px] bg-runiumbrand text-white">Preview</main>' }];
    const preview = buildSandboxedSrcDoc(project, "tailwind-acceptance").srcDoc;
    const exported = (await buildPlaygroundExport(project)).html;
    return { preview, exported, className: project.files[0].content };
  });

  expect(documents.preview).toContain("https://cdn.tailwindcss.com");
  expect(documents.exported).toContain("https://cdn.tailwindcss.com");
  expect(documents.preview.indexOf("tailwind.config")).toBeGreaterThan(documents.preview.indexOf("cdn.tailwindcss.com"));
  expect(documents.exported.indexOf("tailwind.config")).toBeGreaterThan(documents.exported.indexOf("cdn.tailwindcss.com"));
  expect(documents.preview).toContain(documents.className);
  expect(documents.exported).toContain(documents.className);

  await page.setViewportSize({ width: 390, height: 800 });
  await page.setContent(documents.preview, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => getComputedStyle(document.querySelector("#target")!).width === "173px", undefined, { timeout: 30000 });
  await expect.poll(() => page.locator("#target").evaluate(element => getComputedStyle(element).display)).toBe("none");
  await expect.poll(() => page.locator("#target").evaluate(element => getComputedStyle(element).backgroundColor)).toBe("rgb(18, 52, 86)");

  await page.setViewportSize({ width: 800, height: 800 });
  await expect.poll(() => page.locator("#target").evaluate(element => getComputedStyle(element).display)).toBe("block");

  const updatedPreview = await page.evaluate(async () => {
    const [{ makeProject, buildSandboxedSrcDoc }, { buildPlaygroundExport }] = await Promise.all([
      import("/src/components/Utilities/codePlaygroundHelpers.ts"),
      import("/src/components/Utilities/playgroundExport.ts"),
    ]);
    const project = makeProject("Tailwind dynamic edit", "blank");
    project.tailwind = true;
    project.files = [{ id: "html", name: "index.html", lang: "html", content: '<main id="target" class="w-[211px]">Updated</main>' }];
    return { preview: buildSandboxedSrcDoc(project, "tailwind-dynamic").srcDoc, exported: (await buildPlaygroundExport(project)).html };
  });
  expect(updatedPreview.preview).toContain('class="w-[211px]"');
  expect(updatedPreview.exported).toContain('class="w-[211px]"');
  await page.setContent(updatedPreview.preview, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => getComputedStyle(document.querySelector("#target")!).width === "211px", undefined, { timeout: 30000 });
});

test("Tailwind CDN configuration is editable and validates JSON in workspace settings", async ({ page }) => {
  await page.goto("/workspace");
  const simple = page.getByRole("button", { name: "Simple Dev", exact: true });
  if (await simple.getAttribute("aria-pressed") !== "true") await simple.click();
  await openPlaygroundSettings(page);
  await page.locator(".cs-playground-settings summary").filter({ hasText: "Templates and page settings" }).click();
  const config = page.getByRole("textbox", { name: "Tailwind configuration" });
  await config.fill("[");
  await expect(config).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator('[role="alert"]').filter({ hasText: "Invalid Tailwind configuration" })).toBeVisible();
  await config.fill('{"theme":{"extend":{"spacing":{"sidebar":"18rem"}}}}');
  await expect(config).toHaveAttribute("aria-invalid", "false");
});

test("Tailwind build mode is available in project options", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Command palette", exact: true }).click();
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await palette.getByRole("searchbox", { name: "Filter commands" }).fill("Open Project Settings");
  await palette.getByRole("option", { name: /Open Project Settings/i }).click();
  const settings = page.getByRole("region", { name: "Project Settings" }).last();
  await expect(settings).toBeVisible();
  const mode = settings.getByRole("combobox", { name: "Tailwind mode" });
  await expect(mode).toHaveAttribute("data-value", "runtime");
  await chooseRuniumOption(page, mode, "Build-time CSS (v4)");
  await expect(mode).toHaveAttribute("data-value", "build");
  await expect(settings.getByRole("checkbox", { name: "Tailwind utilities" })).toBeVisible();
});

test("build-time Tailwind applies compiled CSS in the visible workspace preview", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Command palette", exact: true }).click();
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await palette.getByRole("searchbox", { name: "Filter commands" }).fill("Open Project Settings");
  await palette.getByRole("option", { name: /Open Project Settings/i }).click();
  const projectSettings = page.getByRole("region", { name: "Project Settings" }).last();
  await expect(projectSettings).toBeVisible();
  await projectSettings.getByRole("checkbox", { name: "Tailwind utilities" }).check();
  await chooseRuniumOption(page, projectSettings.getByRole("combobox", { name: "Tailwind mode" }), "Build-time CSS (v4)");
  await page.keyboard.press("Escape");

  await page.getByRole("tab", { name: "Editor", exact: true }).first().click();
  const editor = page.getByRole("textbox", { name: "Code editor index.html" });
  await editor.fill('<main id="tailwind-target" class="w-[173px] bg-[#123456]">Compiled Tailwind</main>');
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  const target = preview.locator("#tailwind-target");
  await expect(target).toContainText("Compiled Tailwind");
  const computedStyle = async (property: "width" | "backgroundColor") => {
    try { return await target.evaluate((element, key) => getComputedStyle(element)[key], property); }
    catch { return ""; } // Tailwind rebuilds replace the preview document between runs.
  };
  await expect.poll(() => computedStyle("width")).toBe("173px");
  await expect.poll(() => computedStyle("backgroundColor")).toBe("rgb(18, 52, 86)");

  await editor.fill('<main id="tailwind-target" class="w-[211px] bg-[#123456]">Updated Tailwind</main>');
  await expect(editor).toContainText("Updated Tailwind");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  try {
    await expect(target).toContainText("Updated Tailwind", { timeout: 2_000 });
  } catch {
    // A previous Tailwind build can still be replacing the preview document.
    await page.getByRole("button", { name: "Run", exact: true }).click();
    await expect(target).toContainText("Updated Tailwind");
  }
  await expect.poll(() => computedStyle("width")).toBe("211px");
});
