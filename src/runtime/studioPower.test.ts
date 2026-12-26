import { describe, expect, it } from "vitest";
import * as ts from "typescript";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";
import { discoverDevelopmentTasks, planDevelopmentTask, readTaskConfig } from "./studioDevelopmentTasks";
import { inspectStudioArchitecture } from "./studioArchitecture";
import { applyStudioTextHunks, createStudioTextHunks } from "./studioGitHunks";
import { createCodeStudioTypeScriptService } from "../components/Utilities/codeStudioTypeScriptService";

describe("development tasks", () => {
  it("discovers scoped package entries and tests without running package scripts", () => {
    const project = makeProject("Monorepo");
    const file = (name: string, content: string) => ({ id: name, name, content, lang: "js" as const });
    project.files = [
      file("package.json", '{"name":"root","scripts":{"build":"vite build","danger":"rm -rf example"}}'),
      file("packages/app/package.json", '{"name":"app","source":"src/index.ts","scripts":{"test":"vitest"}}'),
      file("packages/app/src/index.ts", "export const n = 1"),
      file("packages/app/src/index.test.ts", "test('ok', () => {})"),
      file("runium.tasks.json", JSON.stringify({ version: 1, tasks: {
        Check: { workflow: { steps: [{ type: "diagnostics" }] } },
        Validate: { dependsOn: ["Check"], workflow: { steps: [{ type: "build" }] } },
      } })),
    ];
    const tasks = discoverDevelopmentTasks(project, { ready: true, scripts: { build: "vite build" } });
    expect(tasks.find(t => t.id === "script:build")?.nativeKind).toBe("build");
    expect(tasks.find(t => t.id === "script:danger")?.unavailable).toBeTruthy();
    expect(tasks.find(t => t.id === "browser:test:packages/app")?.workflow?.steps).toEqual([{ type: "test", path: "packages/app/src/index.test.ts" }]);
    expect(tasks.find(t => t.id === "browser:build:packages/app")?.workflow?.steps).toEqual([{ type: "build", entry: "packages/app/src/index.ts" }]);
    expect(planDevelopmentTask(tasks, "task:Validate").map(t => t.id)).toEqual(["task:Check", "task:Validate"]);
  });
  it("rejects cycles and malformed configuration before execution", () => {
    const project = makeProject("Cycle");
    project.files.push({ id: "config", name: "runium.tasks.json", lang: "js", content: JSON.stringify({ version: 1, tasks: {
      A: { dependsOn: ["B"], workflow: { steps: [{ type: "build" }] } },
      B: { dependsOn: ["A"], workflow: { steps: [{ type: "build" }] } },
    } }) });
    expect(() => planDevelopmentTask(discoverDevelopmentTasks(project), "task:A")).toThrow("cycle");
    expect(() => readTaskConfig([{ name: "runium.tasks.json", content: '{"version":1,"tasks":{"bad":{"command":"secret"}}}' }])).toThrow();
  });
});

describe("source architecture", () => {
  it("reports imports, reverse edges, cycles and dynamic expressions", () => {
    const files = [
      { id: "a", name: "a.ts", content: "import { b } from './b'; import(variable); export const a = b;" },
      { id: "b", name: "b.ts", content: "export { a as b } from './a';" },
    ];
    const result = inspectStudioArchitecture(ts, files, "a.ts", specifier => specifier === "./b" ? "b.ts" : specifier === "./a" ? "a.ts" : undefined);
    expect(result.dependencies).toEqual(expect.arrayContaining([expect.objectContaining({ to: "b.ts", resolution: "project" }), expect.objectContaining({ resolution: "dynamic" })]));
    expect(result.dependents[0]).toMatchObject({ from: "b.ts", kind: "export" });
    expect(result.cycles).toEqual([["a.ts", "b.ts", "a.ts"]]);
  });
  it("uses the TypeScript resolver for source relationships", () => {
    const service = createCodeStudioTypeScriptService(ts, {});
    service.update([{ id: "a", name: "src/a.ts", content: "export { b } from './b';" }, { id: "b", name: "src/b.ts", content: "export const b = 1;" }]);
    expect(service.architecture("src/a.ts").dependencies[0]).toMatchObject({ to: "src/b.ts", resolution: "project" });
  });
});

describe("semantic navigation", () => {
  it("finds cross-file rename locations and call relationships", () => {
    const service = createCodeStudioTypeScriptService(ts, {});
    const source = "export function helper() { return 1; }";
    service.update([
      { id: "a", name: "src/a.ts", content: source },
      { id: "b", name: "src/b.ts", content: "import { helper } from './a'; export function caller() { return helper(); }" },
    ]);
    const offset = source.indexOf("helper");
    const rename = service.intelligence("rename", "src/a.ts", offset).locations ?? [];
    expect(rename.map(item => item.fileName)).toEqual(expect.arrayContaining(["src/a.ts", "src/b.ts"]));
    const incoming = service.intelligence("incomingCalls", "src/a.ts", offset).locations ?? [];
    expect(incoming).toEqual(expect.arrayContaining([expect.objectContaining({ name: "caller" })]));
  });
});

describe("Git text hunks", () => {
  it("applies only selected changes and preserves line endings at EOF", () => {
    const before = "a\nkeep\nb\n", after = "A\nkeep\nB\n";
    expect(createStudioTextHunks(before, after)).toHaveLength(2);
    expect(applyStudioTextHunks(before, after, [0])).toBe("A\nkeep\nb\n");
    expect(applyStudioTextHunks(before, after, [1])).toBe("a\nkeep\nB\n");
    expect(applyStudioTextHunks(before, after, [0, 1])).toBe(after);
    expect(() => applyStudioTextHunks(before, after, [9])).toThrow();
  });
  it("handles insertions, deletions and empty files", () => {
    for (const [before, after] of [["", "hello\n"], ["hello\n", ""], ["a\nb", "a\nx\nb"], ["a\nb", "b"]]) {
      const hunks = createStudioTextHunks(before!, after!);
      expect(applyStudioTextHunks(before!, after!, hunks.map((_, i) => i))).toBe(after);
    }
  });
});
