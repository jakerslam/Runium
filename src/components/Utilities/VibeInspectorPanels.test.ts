import { describe, expect, it } from "vitest";
import { isInspectorProposalStale } from "./VibeInspectorPanels";
import type { SandboxProject } from "./codePlaygroundHelpers";
import type { VibeProposal } from "./codeStudioVibePresentation";

const project = { files: [{ name: "index.html", content: "current" }], packages: ["react"] } as unknown as SandboxProject;
const proposal: VibeProposal = { op: "write", path: "index.html", before: "current", beforeExists: true, content: "next" };

describe("inspector proposal warnings", () => {
  it("detects changed, missing and newly created files", () => {
    expect(isInspectorProposalStale(proposal, project)).toBe(false);
    expect(isInspectorProposalStale({ ...proposal, before: "old" }, project)).toBe(true);
    expect(isInspectorProposalStale({ ...proposal, path: "missing.html" }, project)).toBe(true);
    expect(isInspectorProposalStale({ ...proposal, beforeExists: false }, project)).toBe(true);
  });
  it("detects conflicting renames and dependency changes", () => {
    expect(isInspectorProposalStale({ ...proposal, op: "rename", to: "index.html" }, project)).toBe(true);
    expect(isInspectorProposalStale({ ...proposal, op: "package-add", packageName: "react", beforeExists: false }, project)).toBe(true);
  });
});
