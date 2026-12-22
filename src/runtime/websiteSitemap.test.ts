import { describe, expect, it } from "vitest";
import { createWebsiteSitemap } from "./websiteSitemap";

describe("website sitemap generation", () => {
  it("maps project HTML pages onto a confirmed GitHub Pages base path and omits 404", () => {
    const sitemap = createWebsiteSitemap({ files: [
      { id: "home", name: "index.html", lang: "html", content: "" },
      { id: "about", name: "pages/about us.html", lang: "html", content: "" },
      { id: "nested", name: "pages/docs/index.html", lang: "html", content: "" },
      { id: "404", name: "404.html", lang: "html", content: "" },
      { id: "style", name: "style.css", lang: "css", content: "" },
    ] }, "https://example.com/my-site");
    expect(sitemap).toContain("https://example.com/my-site/");
    expect(sitemap).toContain("https://example.com/my-site/pages/about%20us.html");
    expect(sitemap).toContain("https://example.com/my-site/pages/docs/");
    expect(sitemap).not.toContain("404.html");
  });

  it("requires a confirmed HTTPS site URL and at least one HTML page", () => {
    const project = { files: [{ id: "home", name: "index.html", lang: "html" as const, content: "" }] };
    expect(() => createWebsiteSitemap(project, "http://example.com")).toThrow(/HTTPS/);
    expect(() => createWebsiteSitemap(project, "https://user@example.com")).toThrow(/credentials/);
    expect(() => createWebsiteSitemap({ files: [] }, "https://example.com")).toThrow(/at least one HTML page/);
  });
});
