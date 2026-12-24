import { describe, expect, it } from "vitest";
import { assessStudioImport } from "./codeStudioImportCompatibility";

const files = (entries: Record<string, string>) => Object.entries(entries).map(([name, content]) => ({
  id: name, name, content, lang: "js" as const,
}));
describe("import compatibility", () => {
  it("recognizes static pages without executing source", () => {
    expect(assessStudioImport(files({ "index.html": "<h1>Hello</h1>", "app.js": "throw Error('never run')" })).status).toBe("browser-compatible");
  });
  it("recognizes declared browser React dependencies without warning", () => {
    const result = assessStudioImport(files({ "index.html": '<script type="module" src="./App.tsx"></script>', "package.json": '{"dependencies":{"react":"19","react-dom":"19"}}', "App.tsx": 'import React from "react"; import {createRoot} from "react-dom/client";' }));
    expect(result.status).toBe("browser-compatible");
  });
  it("warns about webpack even when React is present", () => {
    const result = assessStudioImport(files({ "package.json": '{"dependencies":{"react":"1"},"scripts":{"build":"webpack"}}', "webpack.config.js": "throw Error()" }));
    expect(result.status).toBe("unsupported");
    expect(result.message).toContain("webpack");
  });
  it("separates server requirements, adaptations and unknown manifests", () => {
    expect(assessStudioImport(files({ "package.json": '{"dependencies":{"express":"1"}}', "index.html": "" })).status).toBe("native-required");
    expect(assessStudioImport(files({ "package.json": '{"dependencies":{"react":"1"}}', "vite.config.ts": "" })).status).toBe("adaptations");
    expect(assessStudioImport(files({ "package.json": "{" })).status).toBe("unknown");
    expect(assessStudioImport(files({ "notes.txt": "" })).status).toBe("unknown");
  });
});
