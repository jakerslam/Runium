import { describe, expect, it } from "vitest";
import { createWorkspaceBackup, parseWorkspaceBackup } from "./workspaceBackup";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

const project: SandboxProject = { id: "original", name: "Demo", packages: [], files: [
  { id: "file", name: "src/main.js", lang: "js", content: "console.log(1)" }
] };
describe("workspace backups", () => {
  it("restores independent copies with source intact", () => {
    const copies = parseWorkspaceBackup(createWorkspaceBackup([project]));
    expect(copies[0]!.id).not.toBe(project.id);
    expect(copies[0]!.files[0]!.content).toBe(project.files[0]!.content);
  });
  it("rejects invalid formats and unsafe paths", () => {
    expect(() => parseWorkspaceBackup({ version: 2 })).toThrow();
    expect(() => parseWorkspaceBackup(createWorkspaceBackup([{ ...project, files: [{ ...project.files[0]!, name: "../bad" }] }]))).toThrow();
  });
});
