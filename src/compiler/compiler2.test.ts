import { describe, expect, it } from "vitest";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";
import { DEFAULT_PLAYGROUND_CONFIG, preparePlaygroundProject } from "../components/Utilities/playgroundPipeline";
import { findProcessorsByConfigFile, findProcessorsByExtension, getProcessor, listProcessors } from "./processorRegistry";
import { detectProjectProcessors } from "./processorDetection";
import { createBuildPlan } from "./buildPlanner";
import { BoundedBuildCache, VirtualBuildFs } from "./virtualBuildFs";

describe("Runium Compiler 2.0", () => {
  it("registers standard processors with metadata and lookup helpers", () => {
    expect(getProcessor("proc/esbuild")?.category).toBe("bundler");
    expect(getProcessor("proc/babel")?.executionEnv).toBe("web-worker");
    expect(findProcessorsByExtension("App.tsx").some(p => p.id === "proc/esbuild")).toBe(true);
    expect(findProcessorsByConfigFile("tsconfig.json").some(p => p.id === "proc/esbuild")).toBe(true);
    expect(findProcessorsByExtension("index.njk").some(p => p.id === "proc/nunjucks")).toBe(true);
    expect(findProcessorsByExtension("email.mjml").some(p => p.id === "proc/mjml")).toBe(true);
    expect(findProcessorsByConfigFile("tailwind.config.json").some(p => p.id === "proc/tailwindcss")).toBe(true);
    expect(listProcessors("framework-compiler").map(p => p.id)).toEqual(["proc/vue", "proc/svelte"]);
  });

  it("auto-detects mixed-technology files without global preprocessor overrides", () => {
    const project = makeProject("Mixed", "blank");
    project.files = [
      { id: "1", name: "index.html", lang: "html", content: "<h1>Home</h1>" },
      { id: "2", name: "about.md", lang: "html", content: "# About" },
      { id: "3", name: "styles.scss", lang: "css", content: "$c: red; body { color: $c; }" },
      { id: "4", name: "App.tsx", lang: "js", content: "export const App = () => <div/>;" },
      { id: "5", name: "tsconfig.json", lang: "js", content: "{}" },
      { id: "6", name: "email.mjml", lang: "html", content: "<mjml/>" },
      { id: "7", name: "page.njk", lang: "html", content: "<h1>{{ title }}</h1>" },
    ];
    const report = detectProjectProcessors(project);
    expect(report.configFiles).toContain("tsconfig.json");
    expect(report.activeProcessors).toContain("proc/markdown");
    expect(report.activeProcessors).toContain("proc/scss");
    expect(report.activeProcessors).toContain("proc/esbuild");
    expect(report.activeProcessors).toContain("proc/mjml");
    expect(report.activeProcessors).toContain("proc/nunjucks");
  });

  it("plans topological build order and detects circular dependencies", () => {
    const project = makeProject("Graph", "blank");
    project.files = [
      { id: "a", name: "a.ts", lang: "js", content: 'import "./b";' },
      { id: "b", name: "b.ts", lang: "js", content: "export const b = 1;" },
    ];
    const plan = createBuildPlan(project);
    expect(plan.diagnostics).toHaveLength(0);
    expect(plan.nodes.map(n => n.filename)).toEqual(["b.ts", "a.ts"]);

    project.files[1]!.content = 'import "./a";';
    const cyclic = createBuildPlan(project);
    expect(cyclic.diagnostics.some(d => d.level === "error" && d.message.includes("Circular dependency"))).toBe(true);
  });

  it("places build-time Tailwind after each project source and detects its JSON config", () => {
    const project = makeProject("Tailwind plan", "blank");
    project.tailwind = true;
    project.tailwindMode = "build";
    project.files = [
      { id: "html", name: "index.html", lang: "html", content: '<main class="p-4">Hi</main>' },
      { id: "config", name: "tailwind.config.json", lang: "js", content: '{"theme":{}}' },
    ];
    const report = detectProjectProcessors(project);
    expect(report.activeProcessors).toContain("proc/tailwindcss");
    expect(report.configFiles).toContain("tailwind.config.json");
    expect(createBuildPlan(project).nodes.every(node => node.processorIds.at(-1) === "proc/tailwindcss")).toBe(true);
  });

  it("compiles multifile Sass partials through the virtual filesystem without mutating sources", async () => {
    const project = makeProject("Sass Partials", "blank");
    project.playground = { ...DEFAULT_PLAYGROUND_CONFIG };
    project.files = [
      { id: "html", name: "index.html", lang: "html", content: "<p>Hi</p>" },
      { id: "partial", name: "_tokens.scss", lang: "css", content: "$brand: #0ea5e9;" },
      { id: "main", name: "styles.scss", lang: "css", content: '@use "tokens"; p { color: tokens.$brand; }' },
      { id: "js", name: "script.js", lang: "js", content: "" },
    ];
    const prepared = await preparePlaygroundProject(project);
    expect(prepared.files.find(f => f.id === "main")?.content).toContain("color: #0ea5e9");
    expect(prepared.files.find(f => f.id === "partial")?.content).toBe("");
    expect(project.files.find(f => f.id === "partial")?.content).toBe("$brand: #0ea5e9;");
  });

  it("separates sources from artifacts in VirtualBuildFs and bounds BoundedBuildCache", () => {
    const project = makeProject("VFS", "blank");
    const vfs = new VirtualBuildFs(project);
    expect(vfs.listSources()).toContain("index.html");
    expect(vfs.listArtifacts()).toHaveLength(0);
    vfs.writeArtifact({ path: "dist/index.html", kind: "html", content: "<h1>Built</h1>", processors: ["proc/markdown"] });
    expect(vfs.getArtifact("dist/index.html")?.bytes).toBeGreaterThan(0);

    const cache = new BoundedBuildCache<string>(2);
    cache.set("k1", "v1");
    cache.set("k2", "v2");
    cache.set("k3", "v3");
    expect(cache.size).toBe(2);
    expect(cache.get("k1")).toBeUndefined();
    expect(cache.get("k3")).toBe("v3");
  });
});
