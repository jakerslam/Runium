import { describe, expect, it } from "vitest";
import { compilePlaygroundNunjucks } from "./playgroundNunjucks";

describe("compilePlaygroundNunjucks", () => {
  it("renders variables, loops, and autoescapes HTML", () => {
    const output = compilePlaygroundNunjucks(
      `<h1>{{ title }}</h1><ul>{% for item in items %}<li>{{ item }}</li>{% endfor %}</ul>`,
      "index.njk",
      [],
      { title: "Runium <Test>", items: ["alpha", "beta"] },
    );
    expect(output).toBe("<h1>Runium &lt;Test&gt;</h1><ul><li>alpha</li><li>beta</li></ul>");
  });

  it("resolves virtual-FS includes", () => {
    const output = compilePlaygroundNunjucks(
      `{% include "header.njk" %}<main>Body</main>`,
      "index.njk",
      [{ id: "h", name: "header.njk", lang: "html", content: "<header>Top</header>" }],
    );
    expect(output).toBe("<header>Top</header><main>Body</main>");
  });

  it("reports actionable syntax errors with filename", () => {
    expect(() => compilePlaygroundNunjucks("{% if true %}unclosed", "bad.njk", [])).toThrow(/Nunjucks \(bad\.njk\)/);
  });
});
