import { describe, expect, it, vi } from "vitest";
import { makeProject } from "./codePlaygroundHelpers";
import { DEFAULT_PLAYGROUND_CONFIG, preparePlaygroundProject } from "./playgroundPipeline";
import {
  createPluginEntry,
  MAX_PLUGIN_SOURCE_BYTES,
  parsePlaygroundPluginConfig,
  validatePluginEntry,
} from "./playgroundPlugins";
import { runPlaygroundBabelPlugins } from "./playgroundBabel";
import { runPlaygroundPostcssPlugins } from "./playgroundPostcss";
import { lockdownPluginWorkerGlobals, runIsolatedWorkerTask } from "./playgroundPluginWorkerHost";
import { parsePlaygroundManifest } from "./playgroundManifest";
import { buildPlaygroundExport } from "./playgroundExport";
import { decodeStudioShare, encodeStudioShare } from "../../runtime/codeStudioShare";

describe("Babel and custom PostCSS plugins", () => {
  it("executes ordered Blocks for only their configured files and preserves them in imported manifests", async () => {
    const project = makeProject("File Blocks", "blank");
    project.files.push(
      { id: "other-js", name: "other.js", lang: "js", content: "export const unchanged = () => 2;" },
      { id: "other-css", name: "other.css", lang: "css", content: ".plain { width: calc(4px * 2); }" },
    );
    project.files.find(file => file.name === "script.js")!.content = "export const changed = () => 1;";
    project.files.find(file => file.name === "styles.css")!.content = ".processed { width: calc(4px * 2); }";
    project.playground = { ...DEFAULT_PLAYGROUND_CONFIG, filePlugins: {
      "script.js": { babel: [createPluginEntry("babel/transform-arrow-functions")], postcss: [] },
      "styles.css": { babel: [], postcss: [createPluginEntry("postcss/postcss-calc")] },
    } };
    const prepared = await preparePlaygroundProject(project);
    expect(prepared.files.find(file => file.name === "script.js")?.content).not.toContain("=>");
    expect(prepared.files.find(file => file.name === "other.js")?.content).toContain("=>");
    expect(prepared.files.find(file => file.name === "styles.css")?.content).toContain("8px");
    expect(prepared.files.find(file => file.name === "other.css")?.content).toContain("calc(4px * 2)");
    expect(parsePlaygroundManifest(project).playground?.filePlugins?.["styles.css"]?.postcss[0]?.pluginId).toBe("postcss/postcss-calc");
  });
  it("transforms JavaScript with vetted Babel plugins without mutating original source", async () => {
    const project = makeProject("Babel Demo", "blank");
    project.playground = {
      ...DEFAULT_PLAYGROUND_CONFIG,
      plugins: {
        babel: [
          createPluginEntry("babel/proposal-pipeline-operator", { options: { proposal: "hack", topicToken: "%" } }),
          createPluginEntry("babel/proposal-do-expressions"),
        ],
        postcss: [],
      },
    };
    const jsFile = project.files.find(f => f.lang === "js")!;
    jsFile.content = "const double = n => n * 2;\nconst out = 21 |> double(%) |> do { if (% > 40) { % + 1; } else { 0; } };";

    const prepared = await preparePlaygroundProject(project);
    const compiledJs = prepared.files.find(f => f.id === jsFile.id)!.content;
    expect(compiledJs).not.toContain("|>");
    expect(compiledJs).toContain("double(21)");
    expect(jsFile.content).toContain("|>");
    expect(jsFile.content).toContain("do {");
  });

  it("keeps TypeScript and JSX compatible when Babel plugins are enabled", async () => {
    const project = makeProject("TS + Babel", "blank");
    project.playground = {
      ...DEFAULT_PLAYGROUND_CONFIG,
      javascript: "typescript",
      plugins: {
        babel: [createPluginEntry("babel/proposal-pipeline-operator", { options: { proposal: "hack", topicToken: "%" } })],
        postcss: [],
      },
    };
    const jsFile = project.files.find(f => f.lang === "js")!;
    jsFile.content = "const inc = (n: number): number => n + 1;\nexport const value: number = 10 |> inc(%);";

    const prepared = await preparePlaygroundProject(project);
    const compiledJs = prepared.files.find(f => f.id === jsFile.id)!;
    expect(compiledJs.name).toBe("script.ts");
    expect(compiledJs.content).toContain("inc(10)");
  });

  it("respects custom PostCSS plugin execution order", async () => {
    const css = ".card { color: $accent; .title { font-size: 14px; } }";
    const redFirst = await runPlaygroundPostcssPlugins(css, "styles.css", [
      createPluginEntry("postcss/postcss-simple-vars", { options: { variables: { accent: "red" } } }),
      createPluginEntry("postcss/postcss-simple-vars", { options: { variables: { accent: "blue" } } }),
      createPluginEntry("postcss/postcss-nested"),
    ]);
    expect(redFirst).toContain("color: red");
    expect(redFirst).toContain(".card .title");

    const blueFirst = await runPlaygroundPostcssPlugins(css, "styles.css", [
      createPluginEntry("postcss/postcss-simple-vars", { options: { variables: { accent: "blue" } } }),
      createPluginEntry("postcss/postcss-simple-vars", { options: { variables: { accent: "red" } } }),
    ]);
    expect(blueFirst).toContain("color: blue");
  });

  it("rejects invalid plugin options and prototype-pollution keys", () => {
    expect(() => validatePluginEntry({
      id: "1",
      pluginId: "postcss/postcss-calc",
      enabled: true,
      options: { precision: 99 },
    })).toThrow(/Invalid options/);

    expect(() => validatePluginEntry({
      id: "2",
      pluginId: "babel/transform-react-jsx",
      enabled: true,
      options: { runtime: "classic", pragma: "123invalid()" },
    })).toThrow(/Invalid options/);

    const polluted = JSON.parse('{"babel":[{"id":"x","pluginId":"babel/proposal-do-expressions","enabled":true,"options":{"__proto__":{"polluted":true}}}],"postcss":[]}');
    expect(() => parsePlaygroundPluginConfig(polluted)).toThrow(/Invalid options/);
  });

  it("rejects unavailable or unapproved Node-only plugins in registry and manifest", () => {
    expect(() => validatePluginEntry({
      id: "1",
      pluginId: "postcss-import",
      enabled: true,
      options: {},
    })).toThrow(/Unsupported or unapproved plugin/);

    expect(() => parsePlaygroundManifest({
      name: "Untrusted",
      files: [{ name: "index.html", lang: "html", content: "<h1>Hi</h1>" }],
      playground: {
        ...DEFAULT_PLAYGROUND_CONFIG,
        plugins: {
          babel: [{ id: "bad", pluginId: "babel-plugin-macros", enabled: true, options: {} }],
          postcss: [],
        },
      },
    })).toThrow(/Unsupported or unapproved plugin/);
  });

  it("reports actionable errors with plugin name and source location", async () => {
    await expect(
      runPlaygroundBabelPlugins("const x = 1 |> ;", "script.js", [
        createPluginEntry("babel/proposal-pipeline-operator"),
      ]),
    ).rejects.toThrow(/script\.js:\d+:\d+ \[Babel: Pipeline Operator/);

    await expect(
      runPlaygroundPostcssPlugins(".box { color: $missingVar; }", "styles.css", [
        createPluginEntry("postcss/postcss-simple-vars", { options: { silent: false } }),
      ]),
    ).rejects.toThrow(/styles\.css:\d+:\d+ \[PostCSS \(postcss-simple-vars\)\]/);
  });

  it("enforces source size limits and blocks network/script APIs in worker globals", async () => {
    const oversized = "a".repeat(MAX_PLUGIN_SOURCE_BYTES + 16);
    await expect(
      runPlaygroundBabelPlugins(oversized, "script.js", [createPluginEntry("babel/proposal-do-expressions")]),
    ).rejects.toThrow(/exceeds the 1 MiB/);

    const fakeScope: Record<string, unknown> = {
      fetch: () => "ok",
      XMLHttpRequest: function () {},
      WebSocket: function () {},
      EventSource: function () {},
      importScripts: () => {},
    };
    lockdownPluginWorkerGlobals(fakeScope);
    expect(() => (fakeScope.fetch as () => void)()).toThrow(/disabled in the isolated plugin worker/);
    expect(() => (fakeScope.importScripts as () => void)()).toThrow(/disabled in the isolated plugin worker/);
  });

  it("terminates stalled or aborted plugin workers on timeout and cancellation", async () => {
    const terminate = vi.fn();
    const createStalledWorker = () => ({
      onmessage: null,
      onerror: null,
      postMessage: () => { /* intentionally never responds */ },
      terminate,
    }) as unknown as Worker;

    await expect(
      runIsolatedWorkerTask(createStalledWorker, { test: true }, { timeoutMs: 25, label: "Babel plugin processing" }),
    ).rejects.toThrow(/timed out after 25 ms/);
    expect(terminate).toHaveBeenCalledTimes(1);

    const terminateAbort = vi.fn();
    const controller = new AbortController();
    const promise = runIsolatedWorkerTask(
      () => ({ onmessage: null, onerror: null, postMessage: () => {}, terminate: terminateAbort }) as unknown as Worker,
      { test: true },
      { timeoutMs: 5000, signal: controller.signal, label: "PostCSS plugin processing" },
    );
    controller.abort(new DOMException("User cancelled", "AbortError"));
    await expect(promise).rejects.toThrow(/User cancelled/);
    expect(terminateAbort).toHaveBeenCalledTimes(1);
  });

  it("preserves plugin config across portable export, manifest restore, and share links", async () => {
    const project = makeProject("Portable Plugins", "blank");
    project.playground = {
      ...DEFAULT_PLAYGROUND_CONFIG,
      plugins: {
        babel: [createPluginEntry("babel/transform-react-jsx", { options: { runtime: "classic", pragma: "h", pragmaFrag: "Fragment" } })],
        postcss: [
          createPluginEntry("postcss/postcss-simple-vars"),
          createPluginEntry("postcss/postcss-calc", { options: { precision: 3 } }),
        ],
      },
    };
    project.files.find(f => f.lang === "html")!.content = '<div id="app"></div><script src="script.js"></script>';
    project.files.find(f => f.lang === "js")!.content = "const view = <div className='hi'>Hello</div>;";
    project.files.find(f => f.lang === "css")!.content = "$w: 12px; .box { width: calc($w * 3); }";

    const exported = await buildPlaygroundExport(project);
    expect(decodeURIComponent(exported.html)).toContain('h("div"');
    expect(exported.html).toContain("width: calc(36px)");

    const restored = parsePlaygroundManifest(JSON.parse(JSON.stringify(project)));
    expect(restored.playground?.plugins?.babel[0]?.pluginId).toBe("babel/transform-react-jsx");
    expect(restored.playground?.plugins?.babel[0]?.options).toMatchObject({ runtime: "classic", pragma: "h" });
    expect(restored.playground?.plugins?.postcss.map(p => p.pluginId)).toEqual([
      "postcss/postcss-simple-vars",
      "postcss/postcss-calc",
    ]);

    const roundTripped = decodeStudioShare(encodeStudioShare({ version: 1, project })) as { project: typeof project };
    expect(roundTripped.project.playground?.plugins).toEqual(project.playground.plugins);
  });
});
