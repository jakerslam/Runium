import { expect, test } from "@playwright/test";

const templates = [
  {
    name: "Nunjucks",
    filename: "index.njk",
    source: `<main><h1>Template journal</h1>{% for item in ["Atlas", "Orbit"] %}<p>{{ item }}</p>{% endfor %}</main>`,
    heading: "Template journal",
    paragraph: "Orbit",
  },
  {
    name: "MJML",
    filename: "index.mjml",
    source: `<mjml><mj-body><mj-section><mj-column><mj-text font-size="24px">Email journal</mj-text><mj-text>Orbit</mj-text></mj-column></mj-section></mj-body></mjml>`,
    heading: "Email journal",
    paragraph: "Orbit",
  },
] as const;

for (const template of templates) {
  test(`${template.name} renders in preview and static export`, async ({ page }) => {
    await page.goto("/workspace");
    const { encoded, html } = await page.evaluate(async ({ name, filename, source }) => {
      const [{ makeProject }, { encodeStudioShare }, { buildPlaygroundExport }] = await Promise.all([
        import("/src/components/Utilities/codePlaygroundHelpers.ts"),
        import("/src/runtime/codeStudioShare.ts"),
        import("/src/components/Utilities/playgroundExport.ts"),
      ]);
      const project = makeProject(`${name} acceptance`, "blank");
      project.files = [
        { id: "template", name: filename, lang: "html", content: source },
        { id: "styles", name: "styles.css", lang: "css", content: "" },
        { id: "script", name: "script.js", lang: "js", content: "" },
      ];
      return {
        encoded: encodeStudioShare({ version: 1, project }),
        html: (await buildPlaygroundExport(project)).html,
      };
    }, template);

    await page.goto(`/embed/code-studio?run=auto#code=${encoded}`);
    const preview = page.frameLocator('iframe[title="Example result"]');
    await expect(preview.getByText(template.heading)).toBeVisible({ timeout: 20_000 });
    await expect(preview.getByText(template.paragraph)).toBeVisible();

    await page.route("**/template-export/index.html", route => route.fulfill({
      status: 200, contentType: "text/html", body: html,
    }));
    await page.goto("/template-export/index.html");
    await expect(page.getByText(template.heading)).toBeVisible();
    await expect(page.getByText(template.paragraph)).toBeVisible();
  });
}
