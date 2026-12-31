import { describe, expect, it } from "vitest";
import { checkStudioPreviewBudget, MAX_PREVIEW_PROJECT_BYTES, MAX_PREVIEW_SOURCE_BYTES } from "./codeStudioPreviewBudget";

const file = (name: string, content: string, lang: "html" | "css" | "js" = "js") => ({ id: name, name, content, lang });

describe("preview budget", () => {
  it("allows bounded assets and editor-only documentation without changing project files", () => {
    const project = { files: [
      file("index.html", "<h1>Preview</h1>", "html"),
      file("README.md", "a".repeat(MAX_PREVIEW_SOURCE_BYTES + 1)),
      file("image.png", "data:image/png;base64," + "A".repeat(MAX_PREVIEW_SOURCE_BYTES)),
    ] };
    const original = structuredClone(project);
    expect(() => checkStudioPreviewBudget(project)).not.toThrow();
    expect(project).toEqual(original);
  });

  it("counts source across the project, including CSS and HTML", () => {
    expect(() => checkStudioPreviewBudget({ files: [
      file("index.html", "a".repeat(MAX_PREVIEW_SOURCE_BYTES), "html"),
      file("style.css", "x", "css"),
    ] })).toThrow("2 MiB source limit");
  });

  it("counts UTF-8 bytes and bounds all content including assets", () => {
    expect(() => checkStudioPreviewBudget({ files: [file("app.js", "é".repeat(MAX_PREVIEW_SOURCE_BYTES / 2 + 1))] }))
      .toThrow("2 MiB source limit");
    expect(() => checkStudioPreviewBudget({ files: [file("asset.png", "data:" + "a".repeat(MAX_PREVIEW_PROJECT_BYTES))] }))
      .toThrow("16 MiB total project limit");
  });

  it("counts markdown as source when it is a document or stylesheet", () => {
    expect(() => checkStudioPreviewBudget({ files: [file("page.md", "a".repeat(MAX_PREVIEW_SOURCE_BYTES + 1), "html")] }))
      .toThrow("2 MiB source limit");
  });
});
