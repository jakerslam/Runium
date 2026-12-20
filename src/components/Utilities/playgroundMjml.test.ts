import { describe, expect, it } from "vitest";
import { compilePlaygroundMjml } from "./playgroundMjml";

describe("compilePlaygroundMjml", () => {
  it("compiles a responsive MJML email template to HTML", async () => {
    const html = await compilePlaygroundMjml(
      `<mjml><mj-body><mj-section><mj-column><mj-text>Hello Runium</mj-text></mj-column></mj-section></mj-body></mjml>`,
      "email.mjml",
    );
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("Hello Runium");
    expect(html).toContain("<table");
  });
});
