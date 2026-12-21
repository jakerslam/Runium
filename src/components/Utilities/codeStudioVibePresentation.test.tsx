import { describe, expect, it } from "vitest";
import {
  lineDelta, normalizeThread, proposalDiffRows, readVibeProposals, safeContextFile, type VibeThread,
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

  it("rejects protected proposal paths", () => {
    expect(() => readVibeProposals(JSON.stringify({ changes: [{ path: ".env", content: "x" }] }), project)).toThrow("protected path");
  });

  it("computes line additions and removals from the diff", () => {
    expect(lineDelta("a\nb\nc", "a\nnew\nc")).toEqual({ added: 1, removed: 1, approximate: false });
    expect(lineDelta("", "a\nb")).toEqual({ added: 2, removed: 0, approximate: false });
  });

  it("keeps nearby context around changed diff lines", () => {
    const proposal = readVibeProposals(JSON.stringify({ changes: [{ path: "index.html", content: "<main>New</main>\n" }] }), project)[0]!;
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
