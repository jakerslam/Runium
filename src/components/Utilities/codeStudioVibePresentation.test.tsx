import { describe, expect, it } from "vitest";
import {
  applyVibeProposalBatch, lineDelta, normalizeThread, proposalDiffRows, readVibeProposals, safeContextFile, type VibeProposal, type VibeThread,
} from "./codeStudioVibePresentation";
import type { SandboxProject } from "./codePlaygroundHelpers";

const project: SandboxProject = {
  id: "p", name: "Sample", files: [
    { id: "html", name: "index.html", lang: "html", content: "<main>Old</main>\n" },
    { id: "env", name: ".env.local", lang: "js", content: "TOKEN=private" },
    { id: "asset", name: "public/logo.png", lang: "html", content: "data:image/png;base64,AAAA" },
  ], packages: [], folders: ["public"],
};

describe("Vibe Code presentation helpers", () => {
  it("reviews complete standalone operations with the same source protections", () => {
    const operation = JSON.stringify({ op: "write", path: "hello.txt", content: "Hello world\n" });
    expect(readVibeProposals(operation, project)[0]).toMatchObject({ op: "write", path: "hello.txt", content: "Hello world\n" });
    expect(readVibeProposals("```json\n" + operation + "\n```", project)).toHaveLength(1);
    expect(() => readVibeProposals(JSON.stringify({ op: "write", path: ".env", content: "x" }), project)).toThrow("protected path");
    expect(readVibeProposals(operation.slice(0, -1), project)).toEqual([]);
  });
  it("converts unique attached replacements into reviewable writes and rejects ambiguous or stale targets", () => {
    const change = (oldText: string) => JSON.stringify({ changes: [{ op: "replace", path: "index.html", oldText, newText: "Updated" }] });
    expect(readVibeProposals(change("Old"), project, new Set(["index.html"]))[0]).toMatchObject({
      op: "write", path: "index.html", before: project.files[0]!.content, content: project.files[0]!.content.replace("Old", "Updated"),
    });
    expect(() => readVibeProposals(change("missing"), project, new Set(["index.html"]))).toThrow("exactly once");
    const repeated = { ...project, files: [{ ...project.files[0]!, content: "aaa" }] };
    expect(() => readVibeProposals(change("aa"), repeated, new Set(["index.html"]))).toThrow("exactly once");
    expect(() => readVibeProposals(change("Old"), project, new Set())).toThrow("Attach");
  });
  it("keeps credentials and binary assets out of provider context", () => {
    expect(safeContextFile(project.files[0]!)).toBe(true);
    expect(safeContextFile(project.files[1]!)).toBe(false);
    expect(safeContextFile(project.files[2]!)).toBe(false);
  });

  it("records whether a proposed file existed so manual additions are detected as stale", () => {
    const changes = readVibeProposals(JSON.stringify({ changes: [
      { path: "index.html", content: "<main>New</main>\n" },
      { path: "src/new.ts", content: "export {};" },
    ] }), project);
    expect(changes.map(change => change.beforeExists)).toEqual([true, false]);
    expect(changes[1]?.before).toBe("");
  });

  it("applies coordinated file and dependency proposals to one project revision", () => {
    const proposals = readVibeProposals(JSON.stringify({ changes: [
      { path: "index.html", content: "<main>New</main>\n" },
      { path: "src/new.ts", content: "export {};" },
      { op: "package-add", packageName: "date-fns" },
    ] }), project);
    const result = applyVibeProposalBatch(project, proposals);
    expect(result.project?.files.find(file => file.name === "index.html")?.content).toBe("<main>New</main>\n");
    expect(result.project?.files.find(file => file.name === "src/new.ts")?.lang).toBe("js");
    expect(result.project?.folders).toContain("src");
    expect(result.project?.packages).toContain("date-fns");
    expect(project.files[0]?.content).toBe("<main>Old</main>\n");
  });

  it("rejects a batch without partially applying a proposal after a concurrent edit", () => {
    const proposals = readVibeProposals(JSON.stringify({ changes: [
      { path: "index.html", content: "<main>New</main>\n" },
      { path: "src/new.ts", content: "export {};" },
    ] }), project);
    const concurrent = { ...project, files: project.files.map(file => file.name === "index.html" ? { ...file, content: "<main>User edit</main>\n" } : file) };
    const result = applyVibeProposalBatch(concurrent, proposals);
    expect(result.project).toBeNull();
    expect(result.error).toContain("changed after the proposal");
    expect(concurrent.files.some(file => file.name === "src/new.ts")).toBe(false);
  });

  it("rejects protected proposal paths", () => {
    expect(() => readVibeProposals(JSON.stringify({ changes: [{ path: ".env", content: "x" }] }), project)).toThrow("protected path");
  });

  it("rejects ambiguous path segments before a proposal can enter review", () => {
    for (const path of ["src//new.ts", "src/./new.ts", "src/../new.ts", " src/new.ts", "src/new.ts ", "/src/new.ts", "src\\new.ts"]) {
      expect(() => readVibeProposals(JSON.stringify({ changes: [{ path, content: "export {};" }] }), project), path).toThrow("protected path");
    }
  });

  it("rechecks safe normalized paths when applying a batch", () => {
    const malformed = { op: "write", path: "src//new.ts", before: "", beforeExists: false, content: "export {};" } satisfies VibeProposal;
    const result = applyVibeProposalBatch(project, [malformed]);
    expect(result.project).toBeNull();
    expect(result.error).toContain("invalid or protected path");
  });

  it("computes line additions and removals from the diff", () => {
    expect(lineDelta("a\nb\nc", "a\nnew\nc")).toEqual({ added: 1, removed: 1, approximate: false });
    expect(lineDelta("", "a\nb")).toEqual({ added: 2, removed: 0, approximate: false });
    expect(lineDelta("", "a\nb\n")).toEqual({ added: 2, removed: 0, approximate: false });
    expect(lineDelta("a\n", "a\n\n")).toEqual({ added: 1, removed: 0, approximate: false });
  });

  it("keeps nearby context around changed diff lines", () => {
    const withContext = { ...project, files: [{ ...project.files[0]!, content: "<body>\n<main>Old</main>\n</body>\n" }] };
    const proposal = readVibeProposals(JSON.stringify({ changes: [{ path: "index.html", content: "<body>\n<main>New</main>\n</body>\n" }] }), withContext)[0]!;
    const rows = proposalDiffRows(proposal).rows;
    expect(rows.some(row => row.kind === "removed" && row.text === "<main>Old</main>")).toBe(true);
    expect(rows.some(row => row.kind === "added" && row.text === "<main>New</main>")).toBe(true);
    expect(rows.some(row => row.kind === "context")).toBe(true);
  });

  it("normalizes legacy thread data without changing its messages", () => {
    const thread = normalizeThread({ messages: [{ role: "user", content: "Hello", time: 1 }] });
    expect(thread?.title).toBe("New conversation");
    expect((thread as VibeThread).messages).toEqual([{ role: "user", content: "Hello", time: 1 }]);
  });
});
