import { describe, expect, it } from "vitest";
import { makeProject } from "./codePlaygroundHelpers";
import { visualDocuments } from "./visualDocuments";

describe("Visual Dev document discovery", () => {
  it("prefers the document that loads the shared entry over index.html", () => {
    const base = makeProject("Pages", "website");
    const project = { ...base, entryFile: "src/main.tsx", previewDocument: undefined,
      files: [
        { id: "index", name: "index.html", lang: "html" as const, content: "<h1>Other page</h1>" },
        { id: "app", name: "app.html", lang: "html" as const, content: '<script type="module" src="./src/main.tsx"></script>' },
      ] };
    expect(visualDocuments(project)[0]?.id).toBe("app");
    expect(visualDocuments({ ...project, previewDocument: "index.html" })[0]?.id).toBe("index");
  });
  it("prefers the declared JSX entry and discovers hydrated documents", () => {
    const base = makeProject("Pages", "website");
    const project = { ...base, entryFile: "src/start.tsx", files: [
      { id: "app", name: "App.tsx", lang: "js" as const, content: "" },
      { id: "entry", name: "src/start.tsx", lang: "js" as const, content: "" },
    ] };
    expect(visualDocuments(project)[0]?.content).toContain("./src/start.tsx");
    expect(visualDocuments({ ...project, files: [...project.files,
      { id: "html", name: "index.html", lang: "html" as const, content: "<body></body>" }] })[0]?.id).toBe("html");
  });
  it("renders the application before SVG assets when there is no HTML entry", () => {
    const base = makeProject("App", "website");
    const project = { ...base, entryFile: "src/main.tsx", previewDocument: undefined, files: [
      { id: "logo", name: "logo.svg", lang: "text" as const, content: "<svg></svg>" },
      { id: "main", name: "src/main.tsx", lang: "js" as const, content: "" },
    ] };
    expect(visualDocuments(project)[0]?.content).toContain("./src/main.tsx");
    expect(visualDocuments({ ...project, previewDocument: "logo.svg" })[0]?.id).toBe("logo");
  });
});
