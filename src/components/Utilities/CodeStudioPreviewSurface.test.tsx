import { renderToStaticMarkup } from "react-dom/server";
import { createRef } from "react";
import { describe, expect, it } from "vitest";
import { CodeStudioPreviewSurface } from "./CodeStudioPreviewSurface";

describe("preview initialization", () => {
  const props = { frameRef: createRef<HTMLIFrameElement>(), stopped: false, width: "100%", height: "100%", onLoad: () => {} };
  it("shows a status instead of mounting the about:blank sentinel", () => {
    const html = renderToStaticMarkup(<CodeStudioPreviewSurface {...props} srcDoc="about:blank" />);
    expect(html).toContain('role="status"');
    expect(html).toContain("Preparing preview");
    expect(html).not.toContain("<iframe");
  });
  it("renders compiled and native previews without the loading status", () => {
    for (const extra of [{ srcDoc: "<h1>Ready</h1>" }, { srcDoc: "about:blank", nativeUrl: "http://localhost:3000" }]) {
      const html = renderToStaticMarkup(<CodeStudioPreviewSurface {...props} {...extra} />);
      expect(html).toContain("<iframe");
      expect(html).not.toContain("Preparing preview");
    }
  });
});
