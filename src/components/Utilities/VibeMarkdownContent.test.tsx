import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VibeMarkdownContent } from "./VibeMarkdownContent";

describe("Vibe markdown", () => {
  it("renders tables, numbered lists, nested lists and safe code", () => {
    const html = renderToStaticMarkup(<VibeMarkdownContent content={"## Review\n\n| File | Status |\n| --- | --- |\n| a.ts | Ready |\n\n1. First\n   - Nested\n2. Second\n\n```ts\nconst x = '<tag>';\n```"}
      renderCode={(code, lang) => <pre data-lang={lang}>{code}</pre>}/>);
    expect(html).toContain("<table>");
    expect(html).toContain('<th scope="col"');
    expect(html).toContain("<ol");
    expect(html).toContain("<ul>");
    expect(html).toContain("&lt;tag&gt;");
  });
  it("renders collapsible technical details with safe Markdown", () => {
    const html = renderToStaticMarkup(<VibeMarkdownContent content={"<details>\n<summary>Technical details</summary>\n\n**Result**\n\n</details>"} renderCode={() => null}/>);
    expect(html).toContain("<summary>Technical details</summary>");
    expect(html).toContain("<strong>Result</strong>");
    expect(html).toContain("<details");
  });
  it("escapes raw HTML and excludes unsafe links", () => {
    const html = renderToStaticMarkup(<VibeMarkdownContent content={"<script>alert(1)</script>\n\n[bad](javascript:alert)"} renderCode={() => null}/>);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain('href="javascript:');
  });
});
