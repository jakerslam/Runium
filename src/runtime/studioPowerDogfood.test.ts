import { execFileSync } from "node:child_process";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { expect, it } from "vitest";
import * as ts from "typescript";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";
import { createCodeStudioTypeScriptService } from "../components/Utilities/codeStudioTypeScriptService";
import { discoverDevelopmentTasks, discoverTaskPackages } from "./studioDevelopmentTasks";

// Opt-in local measurements. Reads tracked source only and never runs repository scripts.
it.runIf(process.env.RUNIUM_POWER_DOGFOOD === "1")("inspects real repositories", () => {
  const root = process.env.RUNIUM_DOGFOOD_ROOT;
  if (!root) throw new Error("Set RUNIUM_DOGFOOD_ROOT to the directory containing the repositories.");
  const measurements: Record<string, unknown>[] = [];
  for (const name of ["Runium", "Lyceum", "NamespaceAnalyzer", "psych map"]) {
    const directory = name === "Runium" && process.env.RUNIUM_DOGFOOD_RUNIUM_ROOT
      ? process.env.RUNIUM_DOGFOOD_RUNIUM_ROOT : join(root, name);
    const paths = execFileSync("git", ["-C", directory, "ls-files", "-z"], { maxBuffer: 16_000_000 }).toString().split("\0");
    const files = paths.filter(path => /(^|\/)package\.json$|\.[cm]?[jt]sx?$/.test(path) && !/(^|\/)(node_modules|dist|\.git)\//.test(path))
      .slice(0, 3000).flatMap(path => {
        const full = join(directory, path);
        try {
          if (!statSync(full).isFile() || statSync(full).size > 500_000) return [];
          return [{ id: path, name: path, content: readFileSync(full, "utf8"), lang: "js" as const }];
        } catch { return []; }
      });
    const project = makeProject(name); project.files = files;
    let start = performance.now();
    const tasks = discoverDevelopmentTasks(project);
    const taskMs = performance.now() - start;
    const packages = discoverTaskPackages(files);
    const result: Record<string, unknown> = { name, files: files.length, packages: packages.map(p => p.directory || "/"), tasks: tasks.length, taskMs: Math.round(taskMs) };
    if (name === "Runium") {
      const candidates = files.filter(file => file.name.startsWith("src/") && /\.[cm]?[jt]sx?$/.test(file.name));
      const sources = [...candidates.filter(file => file.name.startsWith("src/runtime/studio")),
        ...candidates.filter(file => !file.name.startsWith("src/runtime/studio"))].slice(0, 250);
      const service = createCodeStudioTypeScriptService(ts, {});
      start = performance.now(); service.update(sources);
      result.indexMs = Math.round(performance.now() - start);
      const selected = sources.find(file => file.name === "src/runtime/studioWorkflows.ts") ?? sources[0]!;
      start = performance.now();
      const graph = service.architecture(selected.name);
      result.architectureMs = Math.round(performance.now() - start);
      result.graph = { file: selected.name, sources: graph.filesAnalyzed, dependencies: graph.dependencies.length, dependents: graph.dependents.length, cycles: graph.cycles.length };
      expect(graph.dependencies.length).toBeGreaterThan(0);
      if (selected.name === "src/runtime/studioWorkflows.ts") {
        expect(graph.dependencies).toEqual(expect.arrayContaining([
          expect.objectContaining({ to: "src/runtime/codeStudioBuild.ts", resolution: "project" }),
        ]));
        expect(graph.dependents).toEqual(expect.arrayContaining([
          expect.objectContaining({ from: "src/runtime/studioDevelopmentTasks.ts" }),
        ]));
      }
    }
    expect(packages.length).toBeGreaterThan(0);
    measurements.push(result);
  }
  console.log("PRO_DEV_DOGFOOD " + JSON.stringify(measurements));
  if (process.env.RUNIUM_DOGFOOD_REPORT) writeFileSync(process.env.RUNIUM_DOGFOOD_REPORT, JSON.stringify(measurements, null, 2));
}, 120_000);
