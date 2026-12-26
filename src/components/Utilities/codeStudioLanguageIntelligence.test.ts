import { describe, expect, it } from "vitest";
import { analyzeProjectImports, analyzeProjectImportsAsync } from "./codeStudioLanguageIntelligence";

describe("project import diagnostics", () => {
  it("preserves diagnostics while allowing cancellation", async () => {
    const files = [{ id: "app", name: "app.ts", content: 'import "./missing";' }];
    expect(await analyzeProjectImportsAsync(files, new AbortController().signal)).toEqual(analyzeProjectImports(files));
    const controller = new AbortController();
    controller.abort();
    await expect(analyzeProjectImportsAsync(files, controller.signal)).rejects.toThrow();
  });

  it("resolves relative assets with URL and raw query suffixes", () => {
    const diagnostics = analyzeProjectImports([
      { id: "app", name: "src/App.tsx", content: 'import logo from "./assets/logo.svg?url"; import notes from "./assets/notes.txt?raw";' },
      { id: "logo", name: "src/assets/logo.svg", content: "<svg />" },
      { id: "notes", name: "src/assets/notes.txt", content: "Notes" },
    ]);

    expect(diagnostics).toEqual([]);
  });

  it("continues to report missing query-qualified assets", () => {
    const diagnostics = analyzeProjectImports([
      { id: "app", name: "src/App.tsx", content: 'import logo from "./assets/missing.svg?url";' },
    ]);

    expect(diagnostics).toMatchObject([
      { fileName: "src/App.tsx", message: 'Cannot resolve project import “./assets/missing.svg?url”.' },
    ]);
  });
});
