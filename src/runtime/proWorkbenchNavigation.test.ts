import { describe, expect, it } from "vitest";
import { WorkbenchLocationHistory, WorkbenchHistory, createWorkbenchCommands, parseWorkbenchQuery, rankWorkbenchItems, rankWorkbenchFiles } from "./proWorkbenchNavigation";

describe("professional workbench navigation", () => {
  it("ranks exact paths ahead of fuzzy matches and uses recency for empty queries", () => {
    const paths = ["src/components/App.tsx", "src/App.tsx", "styles.css"];
    expect(rankWorkbenchItems(paths, "src/App", p => p)[0]).toBe("src/App.tsx");
    expect(rankWorkbenchItems(paths, "cmpApp", p => p)).toEqual(["src/components/App.tsx"]);
    expect(rankWorkbenchItems(paths, "", p => p, ["styles.css"], p => p)[0]).toBe("styles.css");
  });
  it("prioritizes exact filenames over directory matches and bounds large results", () => {
    const files = [
      { id: "a", name: "App/components/Other.ts" },
      { id: "b", name: "src/App.ts" },
      { id: "c", name: "tests/App.ts" },
    ];
    expect(rankWorkbenchFiles(files, "App.ts", ["c"]).slice(0, 2).map(file => file.id)).toEqual(["c", "b"]);
    expect(rankWorkbenchFiles(files, "src/App", []).map(file => file.id)).toEqual(["b"]);
    expect(rankWorkbenchFiles(files, "", ["c"], 2).map(file => file.id)).toEqual(["c", "a"]);
    expect(rankWorkbenchFiles(files, "", [], 0)).toEqual([]);
  });
  it("routes prefixes and preserves ordinary file queries", () => {
    expect(parseWorkbenchQuery("> format", "files")).toEqual({ kind: "commands", query: "format" });
    expect(parseWorkbenchQuery("@ render", "files")).toEqual({ kind: "document", query: "render" });
    expect(parseWorkbenchQuery("# render", "files")).toEqual({ kind: "workspace", query: "render" });
    expect(parseWorkbenchQuery(":12", "files")).toEqual({ kind: "line", query: "12" });
  });
  it("preserves forward history until a new location is visited", () => {
    const history = new WorkbenchHistory();
    history.record("a"); history.record("b"); history.record("c");
    expect(history.move(-1)).toBe("b");
    history.record("b");
    expect(history.move(1)).toBe("c");
    history.move(-1); history.record("d");
    expect(history.canForward).toBe(false);
    expect(history.move(-1)).toBe("b");
  });
  it("keeps symbol positions and truncates forward jumps on a new branch", () => {
    const history = new WorkbenchLocationHistory();
    const a = { fileId: "a", from: 2, to: 4 };
    const b = { fileId: "b", from: 10, to: 12 };
    history.record(a); history.record(b);
    expect(history.move(-1)).toEqual(a);
    history.record(a);
    expect(history.move(1)).toEqual(b);
    history.move(-1); history.record({ fileId: "a", from: 8, to: 8 });
    expect(history.canForward).toBe(false);
    expect(history.move(-1)).toEqual(a);
  });
  it("only exposes commands with implemented handlers", () => {
    let called = false;
    const commands = createWorkbenchCommands({ "new-file": () => { called = true; } });
    expect(commands.map(c => c.id)).toEqual(["new-file"]);
    commands[0]!.run();
    expect(called).toBe(true);
  });
});
