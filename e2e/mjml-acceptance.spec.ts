import { expect, test } from "@playwright/test";

const source = `<mjml>
  <mj-head>
    <mj-attributes>
      <mj-text color="#19324d" font-family="Arial, sans-serif" />
      <mj-button background-color="#2463eb" color="#ffffff" />
    </mj-attributes>
    <mj-style inline="inline">.email-copy { letter-spacing: .02em; }</mj-style>
  </mj-head>
  <mj-body background-color="#f3f6fa">
    <mj-section padding="24px" background-color="#ffffff">
      <mj-column>
        <mj-text css-class="email-copy" font-size="24px">Runium update</mj-text>
        <mj-text>Responsive message content</mj-text>
        <mj-button href="https://example.com/learn">Read more</mj-button>
      </mj-column>
    </mj-section>
  </mj-body>
</mjml>`;

test("MJML compiles responsive email, reports diagnostics, previews and exports consistently", async ({ page }) => {
  await page.goto("/workspace");
  const { encoded, html, diagnostics } = await page.evaluate(async (mjml) => {
    const [{ makeProject }, { encodeStudioShare }, { buildPlaygroundExport }, { compilePlaygroundMjml }] = await Promise.all([
      import("/src/components/Utilities/codePlaygroundHelpers.ts"),
      import("/src/runtime/codeStudioShare.ts"),
      import("/src/components/Utilities/playgroundExport.ts"),
      import("/src/components/Utilities/playgroundMjml.ts"),
    ]);
    const project = makeProject("MJML acceptance", "blank");
    project.files = [
      { id: "email", name: "index.mjml", lang: "html", content: mjml },
      { id: "styles", name: "styles.css", lang: "css", content: "" },
      { id: "script", name: "script.js", lang: "js", content: "" },
    ];
    const html = (await buildPlaygroundExport(project)).html;
    const diagnostics = await compilePlaygroundMjml("<mjml><mj-body><mj-section><mj-column><mj-unknown>bad</mj-unknown></mj-column></mj-section></mj-body></mjml>", "invalid.mjml");
    return { encoded: encodeStudioShare({ version: 1, project }), html, diagnostics };
  }, source);

  // Unknown elements produce MJML validation diagnostics; compilation should still
  // return usable HTML in soft-validation mode.
  expect(diagnostics).toContain("<!doctype html>");
  expect(html).toContain("@media");
  expect(html).toContain("#2463eb");
  expect(html).toContain("Read more");

  await page.goto(`/embed/code-studio?run=auto#code=${encoded}`);
  const preview = page.frameLocator('iframe[title="Example result"]');
  await expect(preview.getByText("Runium update")).toBeVisible({ timeout: 20_000 });
  await expect(preview.getByRole("link", { name: "Read more" })).toHaveAttribute("href", "https://example.com/learn");

  await page.route("**/mjml-export/index.html", route => route.fulfill({
    status: 200, contentType: "text/html", body: html,
  }));
  await page.goto("/mjml-export/index.html");
  await expect(page.getByText("Runium update")).toBeVisible();
  await expect(page.getByRole("link", { name: "Read more" })).toHaveAttribute("href", "https://example.com/learn");
});
