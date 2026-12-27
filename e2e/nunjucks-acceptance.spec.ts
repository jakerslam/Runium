import { expect, test } from "@playwright/test";

test("Nunjucks compiles project templates consistently in preview and export", async ({ page }) => {
  await page.goto("/workspace");
  const { encoded, html } = await page.evaluate(async () => {
    const [{ makeProject }, { encodeStudioShare }, { buildPlaygroundExport }] = await Promise.all([
      import("/src/components/Utilities/codePlaygroundHelpers.ts"),
      import("/src/runtime/codeStudioShare.ts"),
      import("/src/components/Utilities/playgroundExport.ts"),
    ]);
    const project = makeProject("Nunjucks acceptance", "blank");
    project.files = [
      { id: "page", name: "pages/index.njk", lang: "html", content: `{% set title = "Nunjucks acceptance" %}{% include "partials/header.njk" %}<main><h1>{{ title }}</h1>{% for item in items %}<p>{{ loop.index }}: {{ item }}</p>{% endfor %}{% if showFooter %}<footer>Conditional footer</footer>{% endif %}</main>` },
      { id: "header", name: "partials/header.njk", lang: "html", content: "<header>Nested virtual include</header>" },
      { id: "styles", name: "styles.css", lang: "css", content: "" },
      { id: "script", name: "script.js", lang: "js", content: "" },
    ];
    project.playground = { ...project.playground, context: { items: ["first", "second"], showFooter: true } };
    return { encoded: encodeStudioShare({ version: 1, project }), html: (await buildPlaygroundExport(project)).html };
  });

  await page.goto(`/embed/code-studio?run=auto#code=${encoded}`);
  const preview = page.frameLocator('iframe[title="Example result"]');
  for (const content of ["Nested virtual include", "Nunjucks acceptance", "1: first", "2: second", "Conditional footer"]) {
    await expect(preview.getByText(content, { exact: true })).toBeVisible({ timeout: 20_000 });
  }

  await page.route("**/nunjucks-export/index.html", route => route.fulfill({ status: 200, contentType: "text/html", body: html }));
  await page.goto("/nunjucks-export/index.html");
  for (const content of ["Nested virtual include", "Nunjucks acceptance", "1: first", "2: second", "Conditional footer"]) {
    await expect(page.getByText(content, { exact: true })).toBeVisible();
  }
});

test("standalone project settings validate Nunjucks template context JSON", async ({ page }) => {
  await page.goto("/workspace?workspace=playground");
  const settingsButton = page.getByRole("button", { name: "Settings", exact: true });
  await expect(settingsButton).toBeVisible({ timeout: 20_000 });
  await settingsButton.click();
  await page.getByText("Templates and page settings", { exact: true }).click();
  const editor = page.getByRole("textbox", { name: "Nunjucks template context" });
  await expect(editor).toBeVisible();
  await editor.fill('{"items":["sample"],"showFooter":true}');
  await expect(editor).toHaveAttribute("aria-invalid", "false");
  await editor.fill('{"items": [');
  await expect(editor).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("alert")).toContainText("Invalid template context");
});

test("Nunjucks failures identify the source file without exposing template internals", async ({ page }) => {
  await page.goto("/workspace");
  const { encoded } = await page.evaluate(async () => {
    const [{ makeProject }, { encodeStudioShare }] = await Promise.all([
      import("/src/components/Utilities/codePlaygroundHelpers.ts"),
      import("/src/runtime/codeStudioShare.ts"),
    ]);
    const project = makeProject("Invalid Nunjucks", "blank");
    project.files = [
      { id: "bad", name: "pages/broken.njk", lang: "html", content: "{% if true %}<p>unfinished" },
      { id: "styles", name: "styles.css", lang: "css", content: "" },
      { id: "script", name: "script.js", lang: "js", content: "" },
    ];
    return { encoded: encodeStudioShare({ version: 1, project }) };
  });
  await page.goto(`/embed/code-studio?run=auto#code=${encoded}`);
  await expect(page.getByRole("alert")).toContainText("Nunjucks (pages/broken.njk)", { timeout: 20_000 });
  await expect(page.getByRole("alert")).not.toContainText("TypeError");
});
