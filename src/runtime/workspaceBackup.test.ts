import { describe, expect, it } from "vitest";
import { createWorkspaceBackup, parseWorkspaceBackup, parseWorkspaceBackupWithLibrary } from "./workspaceBackup";
import { emptyMetadata } from "./projectLibraryModel";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

const project: SandboxProject = { id: "original", name: "Demo", packages: [], files: [
  { id: "file", name: "src/main.js", lang: "js", content: "console.log(1)" }
] };
describe("workspace backups", () => {
  it("restores organization under new IDs and accepts older backups", () => {
    const library = { projects: { original: { ...emptyMetadata(), favorite: true, collection: "Work", tags: ["web"] } }, collections: ["Work"] };
    const restored = parseWorkspaceBackupWithLibrary(createWorkspaceBackup([project], library));
    const id = restored.projects[0]!.id;
    expect(id).not.toBe(project.id);
    expect(restored.library.projects[id]).toMatchObject({ favorite: true, collection: "Work", tags: ["web"] });
    expect(restored.library.collections).toEqual(["Work"]);
    expect(parseWorkspaceBackupWithLibrary(createWorkspaceBackup([project])).library.projects).toEqual({});
  });
  it("restores independent copies with source intact", () => {
    const copies = parseWorkspaceBackup(createWorkspaceBackup([project]));
    expect(copies[0]!.id).not.toBe(project.id);
    expect(copies[0]!.files[0]!.content).toBe(project.files[0]!.content);
  });
  it("excludes secret files from portable backups while retaining the local project", () => {
    const source = { ...project, files: [...project.files, { id: "secret", name: ".env.local", lang: "js" as const, content: "TOKEN=secret" }] };
    const backup = createWorkspaceBackup([source]);
    expect(JSON.stringify(backup)).not.toContain("TOKEN=secret");
    expect(backup.projects[0]?.files.some(file => file.name === ".env.local")).toBe(false);
    expect(source.files.some(file => file.name === ".env.local")).toBe(true);
  });
  it("rejects invalid formats and unsafe paths", () => {
    expect(() => parseWorkspaceBackup({ version: 2 })).toThrow();
    expect(() => parseWorkspaceBackup(createWorkspaceBackup([{ ...project, files: [{ ...project.files[0]!, name: "../bad" }] }]))).toThrow();
  });
  it("preserves the selected preview document and rejects nonexistent ones", () => {
    const source: SandboxProject = { ...project, previewDocument: "about.html", files: [
      ...project.files, { id: "html", name: "about.html", lang: "html", content: "<h1>About</h1>" }
    ] };
    expect(parseWorkspaceBackup(createWorkspaceBackup([source]))[0]?.previewDocument).toBe("about.html");
    expect(() => parseWorkspaceBackup(createWorkspaceBackup([{ ...source, previewDocument: "missing.html" }]))).toThrow(/preview/);
  });
});
