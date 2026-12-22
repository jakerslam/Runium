import { zipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { mergeStudioImports, readStudioArchive } from "./codeStudioProjectImports";
import type { SandboxProject } from "./codePlaygroundHelpers";

const project: SandboxProject = { id: "p", name: "Project", packages: [], files: [
  { id: "existing", name: "src/main.ts", lang: "js", content: "old" },
] };

describe("project archive imports", () => {
  it("preserves nested source and binary assets", async () => {
    const bytes = zipSync({ "src/main.ts": strToU8("export const n = 1"), "public/img.png": new Uint8Array([1, 2, 3]) });
    const result = await readStudioArchive(new File([new Uint8Array(bytes)], "project.zip"));
    expect(result.folders).toEqual(["src", "public"]);
    expect(result.files[0]).toMatchObject({ name: "src/main.ts", content: "export const n = 1" });
    expect(result.files[1]).toMatchObject({ name: "public/img.png", content: "data:image/png;base64,AQID" });
    const replaced = mergeStudioImports(project, result.files, result.folders, "replace");
    expect(replaced.project.files[0]).toMatchObject({ id: "existing", content: "export const n = 1" });
    expect(mergeStudioImports(project, result.files, result.folders, "skip").project.files).toHaveLength(2);
    expect(mergeStudioImports(project, result.files, result.folders, "keep-both").project.files[1]?.name).toBe("src/main (2).ts");
    expect(project.files[0]?.content).toBe("old");
  });

  it("applies per-file conflict decisions while preserving originals for keep-both", () => {
    const current: SandboxProject = { id: "p", name: "Project", packages: [], files: [
      { id: "html", name: "index.html", lang: "html", content: "old page" },
      { id: "css", name: "styles.css", lang: "css", content: "old styles" },
      { id: "script", name: "script.js", lang: "js", content: "existing script" },
    ] };
    const incoming = [
      { id: "new-html", name: "index.html", lang: "html" as const, content: "new page" },
      { id: "new-css", name: "styles.css", lang: "css" as const, content: "new styles" },
      { id: "new-script", name: "script.js", lang: "js" as const, content: "ignored script" },
    ];
    const choices = new Map([["index.html", "replace" as const], ["styles.css", "keep-both" as const], ["script.js", "skip" as const]]);
    const merged = mergeStudioImports(current, incoming, [], choices).project;
    expect(merged.files.find(file => file.name === "index.html")?.content).toBe("new page");
    expect(merged.files.find(file => file.name === "styles (2).css")?.content).toBe("new styles");
    expect(merged.files.find(file => file.name === "script.js")?.content).toBe("existing script");
  });

  it("rejects traversal before merging", async () => {
    const bytes = zipSync({ "../escape.txt": strToU8("bad") });
    await expect(readStudioArchive(new File([new Uint8Array(bytes)], "bad.zip"))).rejects.toThrow("Unsafe archive path");
  });
});
