import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { importPlayground } from "./playgroundImport";
import { preparePlaygroundProject } from "./playgroundPipeline";
import { DEFAULT_PLAYGROUND_CONFIG } from "./playgroundPipeline";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

function archive(files: Record<string, string>) {
  const bytes = zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])));
  return new File([new Uint8Array(bytes)], "example.zip");
}

describe("portable playground imports", () => {
  it("preserves full-stack lockfile projects without executing or flattening source", async () => {
    const project = await importPlayground(archive({
      "index.html": '<div id="root"></div><script type="module" src="/src/main.jsx"></script>',
      "src/main.jsx": "export const app = 1",
      "server.mjs": "export const server = 1",
      "package.json": '{"scripts":{"dev":"vite"}}',
      "pnpm-lock.yaml": "lockfileVersion: '9.0'",
      "node_modules/ignored.js": "generated",
    }));
    expect(project.files.map(f => f.name)).toEqual(["index.html", "src/main.jsx", "server.mjs", "package.json", "pnpm-lock.yaml"]);
    expect(project.files[0]?.content).toContain('src="/src/main.jsx"');
    expect(project.entryFile).toBe("src/main.jsx");
  });
  it("preserves CodePen-style asset bytes and document references", async () => {
    const project = await importPlayground(archive({
      "index.html": '<html lang="fr"><head><link rel="stylesheet" href="css/style.css"></head><body><img src="assets/icon.png"><script src="js/script.js"></script></body></html>',
      "css/style.css": "body { color: red }", "js/script.js": "console.log('ready')", "assets/icon.png": "abc",
    }));
    expect(project.files.find(f => f.name === "assets/icon.png")?.content).toBe("data:image/png;base64,YWJj");
    expect(project.files.find(f => f.name === "index.html")?.content).toContain('src="js/script.js"');
    expect(project.files.find(f => f.name === "index.html")?.content).toContain('lang="fr"');
  });
  it("restores an exported build manifest without reusing project identities", async () => {
    const original = { id: "old", name: "Example", files: [{ id: "file", name: "src/main.ts", lang: "js", content: "export const x = 1" }], packages: ["react@19.2.0"], entryFile: "src/main.ts", folders: ["src"], tailwind: true, tailwindMode: "build", browserPackageLock: { react: { requested: "19.2.0", version: "19.2.0" } }, browserTypeFiles: { "node_modules/react/index.d.ts": "export {}" }, playground: { ...DEFAULT_PLAYGROUND_CONFIG, javascript: "typescript" } };
    const project = await importPlayground(archive({ "playground.json": JSON.stringify(original), "dist/index.html": "built" }));
    expect(project.id).not.toBe(original.id);
    expect(project.files[0].id).not.toBe("file");
    expect(project).toMatchObject({ name: original.name, entryFile: original.entryFile, folders: original.folders, tailwind: true, tailwindMode: "build", packages: original.packages, browserPackageLock: original.browserPackageLock, browserTypeFiles: original.browserTypeFiles, playground: original.playground });
  });
  it("preserves bounded Tailwind Play CDN configuration and rejects oversized values", async () => {
    const tailwindConfig = { theme: { extend: { colors: { brand: "#123456" } } } };
    const original = { name: "Configured Tailwind", files: [{ name: "index.html", lang: "html", content: "<main>Hi</main>" }], packages: [], playground: { ...DEFAULT_PLAYGROUND_CONFIG, tailwindConfig } };
    const project = await importPlayground(archive({ "playground.json": JSON.stringify(original), "dist/index.html": "built" }));
    expect(project.playground?.tailwindConfig).toEqual(tailwindConfig);
    const oversized = { name: "Oversized Tailwind", files: [{ name: "index.html", lang: "html", content: "" }], packages: [], playground: { ...DEFAULT_PLAYGROUND_CONFIG, tailwindConfig: { token: "x".repeat(20_001) } } };
    await expect(importPlayground(archive({ "playground.json": JSON.stringify(oversized) }))).rejects.toThrow("Invalid Tailwind CDN configuration");
  });
  it("rejects unsafe paths and malformed settings in embedded manifests", async () => {
    const base = { name: "Bad", files: [{ name: "../secret", lang: "js", content: "x" }], packages: [] };
    await expect(importPlayground(archive({ "playground.json": JSON.stringify(base) }))).rejects.toThrow("Invalid playground file");
    const safe = { ...base, files: [{ name: "main.js", lang: "js", content: "x" }] };
    await expect(importPlayground(archive({ "playground.json": JSON.stringify({ ...safe, entryFile: "missing.js" }) }))).rejects.toThrow("entry file");
    await expect(importPlayground(archive({ "playground.json": JSON.stringify({ ...safe, browserTypeFiles: { "../index.d.ts": "export {}" } }) }))).rejects.toThrow("type snapshot");
    await expect(importPlayground(archive({ "playground.json": JSON.stringify({ ...safe, playground: { ...DEFAULT_PLAYGROUND_CONFIG, resources: [{ id: "x", kind: "script", enabled: true, url: "javascript:alert(1)" }] } }) }))).rejects.toThrow("resource");
  });
  it("preserves root package dependencies and CodePen source paths without installing packages", async () => {
    const project = await importPlayground(archive({
      "src/index.html": "<main>Example</main>", "src/main.tsx": "export const value = 1;",
      "dist/index.html": "<p>Built</p>",
      "package.json": JSON.stringify({ dependencies: { react: "^18.3.1", "@scope/widget": "1.2.0", unsafe: "file:../private" } }),
    }));
    expect(project.packages).toEqual(["react@^18.3.1", "@scope/widget@1.2.0"]);
    expect(project.files.some(f => f.name === "dist/index.html")).toBe(true);
    expect(project.files.map(f => f.name)).toContain("src/index.html");
    expect(project.files.map(f => f.name)).toContain("src/main.tsx");
    expect(project.files.map(f => f.name)).toContain("dist/index.html");
    expect(project.files.map(f => f.name)).toContain("styles.css");
    expect(project.entryFile).toBe("src/main.tsx");
  });
  it("preserves and selects the entry from the exact Dogfood IV dashboard archive", async () => {
    const bytes = await readFile(resolve(process.cwd(), "docs/quality/dogfood-iv-evidence/dashboard.zip"));
    const project = await importPlayground(new File([new Uint8Array(bytes)], "dashboard.zip"));
    expect(project.files.map(file => file.name)).toEqual([
      "index.html", "styles.css", "App.tsx", "src/components/Metric.tsx", "src/data.ts", "package.json",
    ]);
    expect(project.entryFile).toBe("App.tsx");
    expect(project.packages).toEqual(["react@19.0.0", "react-dom@19.0.0"]);
    expect(project.files.find(file => file.name === "index.html")?.content).toContain('src="./App.tsx"');
    expect(project.files.find(file => file.name === "App.tsx")?.content).toContain("createRoot");
    expect(project.files.find(file => file.name === "src/components/Metric.tsx")?.content).toContain("Metric");
    expect(project.files.find(file => file.name === "src/data.ts")?.content).toContain("export");
  });
  it("keeps lockfile project paths and selects the script referenced by root HTML", async () => {
    const project = await importPlayground(archive({
      "index.html": '<main id="root"></main><script type="module" src="./App.tsx"></script>',
      "App.tsx": "import {Metric} from './src/Metric';",
      "src/Metric.tsx": "export const Metric = () => null;",
      "src/data.ts": "export const value = 1;",
      "package.json": JSON.stringify({ dependencies: { react: "19.0.0" } }),
      "pnpm-lock.yaml": "lockfileVersion: '9.0'",
      "vite.config.ts": "export default {};",
    }));
    expect(project.files.map(file => file.name)).toEqual(expect.arrayContaining([
      "index.html", "App.tsx", "src/Metric.tsx", "src/data.ts", "package.json", "pnpm-lock.yaml", "vite.config.ts",
    ]));
    expect(project.entryFile).toBe("App.tsx");
  });
  it("recognizes Stylus source without changing its content", async () => {
    const project = await importPlayground(archive({ "src/styles.styl": "accent = red\nbody\n  color accent" }));
    expect(project.playground?.css).toBe("stylus");
    expect(project.files.find(f => f.name === "src/styles.styl")?.content).toContain("color accent");
  });
  it("recognizes Pug source without parsing it as HTML", async () => {
    const project = await importPlayground(archive({ "src/index.pug": "h1 Hello\n  span world" }));
    expect(project.playground?.html).toBe("pug");
    expect(project.files.find(f => f.name === "src/index.pug")?.content).toBe("h1 Hello\n  span world");
  });
  it("preserves authored Markdown and CoffeeScript while compiling a preview", async () => {
    const project = await importPlayground(archive({ "src/index.md": "# Hello", "src/main.coffee": "square = (x) -> x * x" }));
    expect(project.playground?.html).toBe("markdown");
    expect(project.playground?.javascript).toBe("coffee");
    const preview = await preparePlaygroundProject(project);
    expect(preview.files.find(f => f.name === "src/main.js")?.content).toContain("function");
    expect(project.files.find(f => f.name === "src/main.coffee")?.content).toContain("->");
  });
  it("rejects case-insensitive conflicts", async () => {
    await expect(importPlayground(archive({ "src/index.html": "a", "src/INDEX.html": "b" }))).rejects.toThrow("Conflicting");
  });
  it("rejects malformed archives", async () => {
    await expect(importPlayground(new File(["not a zip"], "bad.zip"))).rejects.toThrow();
  });
});
