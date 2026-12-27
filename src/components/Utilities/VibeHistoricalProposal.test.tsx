import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { VibeHistoricalProposal } from "./VibeHistoricalProposal";

it("renders historical file content as read-only escaped text", () => {
  const payload = JSON.stringify({ changes: [{ op: "write", path: "a.html", content: "<script>alert(1)</script>" }] });
  const html = renderToStaticMarkup(<VibeHistoricalProposal changes={[{ op: "write", path: "a.html" }]} payload={payload}/>);
  expect(html).toContain('aria-label="Proposed content for a.html"');
  expect(html).toContain("&lt;script&gt;");
  expect(html).not.toContain("<script>");
  expect(html).not.toContain("<button");
});
