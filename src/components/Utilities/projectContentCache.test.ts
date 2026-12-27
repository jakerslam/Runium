import { describe, expect, it } from "vitest";
import { ProjectContentCache, trimEditorBodies } from "./projectContentCache";
import type { SandboxProject } from "./codePlaygroundHelpers";

describe("revision-scoped file content cache", () => {
  it("evicts least recently used clean bodies and distinguishes revisions", () => {
    const cache = new ProjectContentCache(8);
    cache.set("p", 1, "a", "aa");
    cache.set("p", 1, "b", "bb");
    expect(cache.get("p", 1, "a")).toBe("aa");
    cache.set("p", 1, "c", "cc");
    expect(cache.get("p", 1, "b")).toBeUndefined();
    expect(cache.get("p", 2, "a")).toBeUndefined();
    expect(cache.get("p", 1, "a")).toBe("aa");
  });

  it("invalidates one project and does not retain oversized bodies", () => {
    const cache = new ProjectContentCache(8);
    cache.set("p", 1, "a", "");
    cache.set("q", 1, "a", "ok");
    cache.set("q", 1, "large", "oversized");
    cache.invalidateProject("p");
    expect(cache.get("p", 1, "a")).toBeUndefined();
    expect(cache.get("q", 1, "a")).toBe("ok");
    expect(cache.get("q", 1, "large")).toBeUndefined();
  });
});

it("evicts only clean, non-visible bodies and keeps dirty edits", () => {
  const baseline: SandboxProject = { id: "p", name: "P", packages: [], files: ["a", "b", "c", "d"].map(id => ({
    id, name: id + ".js", lang: "js", content: "body",
  })) };
  const project = { ...baseline, files: baseline.files.map(file => file.id === "b" ? { ...file, content: "draft" } : file) };
  const result = trimEditorBodies(project, baseline, new Set(["c"]), 8, 1, new Map([["d", 100]]));
  expect(result.project.files.find(file => file.id === "a")?.unloaded).toBe(true);
  expect(result.baseline.files.find(file => file.id === "a")?.unloaded).toBe(true);
  expect(result.project.files.find(file => file.id === "b")?.content).toBe("draft");
  expect(result.project.files.find(file => file.id === "c")?.content).toBe("body");
});
