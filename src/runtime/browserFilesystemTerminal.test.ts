import { describe, expect, it } from "vitest";
import { executeBrowserFilesystemCommand } from "./browserFilesystemTerminal";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import type { TerminalSessionRecord } from "./terminalSessionService";

const project: SandboxProject = {
  id: "p1",
  name: "Demo",
  packages: [],
  files: [
    { id: "f1", name: "items.txt", lang: "js", content: "banana\napple\nbanana\ncherry" },
  ],
};

const session: TerminalSessionRecord = {
  id: "s1",
  name: "Terminal 1",
  cwd: "/",
  output: [],
  history: [],
  status: "idle",
  clearRevision: 0,
};

describe("browserFilesystemTerminal text commands", () => {
  it("supports grep -i -n", () => {
    const res = executeBrowserFilesystemCommand("grep -in BANANA items.txt", session, { project });
    expect(res.output).toEqual(["1:banana", "3:banana"]);
  });

  it("supports sort, uniq -c, and wc -l in a pipe", () => {
    const sorted = executeBrowserFilesystemCommand("cat items.txt | sort | uniq", session, { project });
    expect(sorted.output).toEqual(["apple", "banana", "cherry"]);

    const counted = executeBrowserFilesystemCommand("cat items.txt | sort | uniq -c", session, { project });
    expect(counted.output).toEqual(["1 apple", "2 banana", "1 cherry"]);

    const lines = executeBrowserFilesystemCommand("wc -l items.txt", session, { project });
    expect(lines.output).toEqual(["4 items.txt"]);
  });

  it("rejects unsupported flags explicitly", () => {
    expect(() => executeBrowserFilesystemCommand("grep -z foo items.txt", session, { project })).toThrow(/unsupported flag/);
    expect(() => executeBrowserFilesystemCommand("wc -z items.txt", session, { project })).toThrow(/unsupported flag/);
    expect(() => executeBrowserFilesystemCommand("sort -z items.txt", session, { project })).toThrow(/unsupported flag/);
    expect(() => executeBrowserFilesystemCommand("uniq -z items.txt", session, { project })).toThrow(/unsupported flag/);
  });
});
