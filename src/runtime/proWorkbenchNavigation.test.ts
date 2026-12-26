import { describe, expect, it } from "vitest";
import { WorkbenchHistory, createWorkbenchCommands, parseWorkbenchQuery, rankWorkbenchItems } from "./proWorkbenchNavigation";

describe("professional workbench navigation", () => {
  it("ranks exact paths ahead of fuzzy matches and uses recency for empty queries", () => {
    const paths = ["src/components/App.tsx", "src/App.tsx", "styles.css"];
    expect(rankWorkbenchItems(paths, "src/App", p => p)[0]).toBe("src/App.tsx");
    expect(rankWorkbenchItems(paths, "cmpApp", p => p)).toEqual(["src/components/App.tsx"]);
    expect(rankWorkbenchItems(paths, "", p => p, ["styles.css"], p => p)[0]).toBe("styles.css");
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
  it("only exposes commands with implemented handlers", () => {
    let called = false;
    const commands = createWorkbenchCommands({ "new-file": () => { called = true; } });
    expect(commands.map(c => c.id)).toEqual(["new-file"]);
    commands[0]!.run();
    expect(called).toBe(true);
  });
});
