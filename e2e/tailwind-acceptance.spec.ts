import { expect, test } from "@playwright/test";

test("Tailwind Play CDN transforms configured utilities in preview and export", async ({ page }) => {
  await page.goto("/");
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
  await page.goto("/");
  const simple = page.getByRole("button", { name: "Simple Dev", exact: true });
  if (await simple.getAttribute("aria-pressed") !== "true") await simple.click();
  await page.locator(".cs-playground-bar").getByRole("button", { name: /Settings/ }).click();
  const config = page.getByRole("textbox", { name: "Tailwind Play CDN configuration" });
  await config.fill("[");
  await expect(config).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator('[role="alert"]').filter({ hasText: "Invalid Tailwind configuration" })).toBeVisible();
  await config.fill('{"theme":{"extend":{"spacing":{"sidebar":"18rem"}}}}');
  await expect(config).toHaveAttribute("aria-invalid", "false");
});
