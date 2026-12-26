import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProjectLoadingExplorer } from "./ProjectLoadingExplorer";
import { projectMetadata, snapshotProject, markProjectRevision, projectRevision } from "./projectFileStorage";
import type { SandboxProject } from "./codePlaygroundHelpers";

describe("project loading metadata", () => {
  it("shows file names without exposing or modifying source bodies", () => {
    const project: SandboxProject = {
      id: "p", name: "Example", packages: [],
      files: [{ id: "a", name: "src/app.ts", lang: "js", content: "private source" }],
    };
    const metadata = projectMetadata(project);
    const markup = renderToStaticMarkup(<ProjectLoadingExplorer project={metadata} />);
    expect(metadata.files[0].content).toBe("");
    expect(project.files[0].content).toBe("private source");
    expect(markup).toContain("src/app.ts");
    expect(markup).toContain('aria-busy="true"');
    expect(markup).not.toContain("private source");
    expect(markup).not.toContain("<button");
  });

  it("retains revision identity when taking a hydrated snapshot", () => {
    const project = markProjectRevision({ id: "p", name: "Example", packages: [], files: [] }, 3);
    expect(projectRevision(snapshotProject(project))).toBe(3);
  });
});
