import { describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { studioArchive, studioArchiveBase64, studioBuildManifest } from "./codeStudioExport";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";

describe("portable Studio archives", () => {
  const files = [{ id: "1", name: "src/index.js", lang: "js" as const, content: "console.log(42)" },
    { id: "2", name: "image.png", lang: "html" as const, content: "data:image/png;base64,AQID" }];
  it("round trips text, binary data and empty directories", () => {
    const bytes = studioArchive(files, ["empty"]);
    const entries = unzipSync(Uint8Array.from(atob(studioArchiveBase64(bytes)), char => char.charCodeAt(0)));
    expect(strFromU8(entries["src/index.js"]!)).toBe("console.log(42)");
    expect([...entries["image.png"]!]).toEqual([1, 2, 3]);
    expect(entries["empty/"]).toBeDefined();
  });
  it("rejects traversal and duplicate paths", () => {
    expect(() => studioArchive([{ ...files[0]!, name: "../escape" }])).toThrow();
    expect(() => studioArchive([files[0]!, files[0]!])).toThrow();
  });
  it("identifies the source revision and each generated page", async () => {
    const project = makeProject("Manifest", "counter");
    const manifest = await studioBuildManifest(project, [{ name: "index.html", html: "<h1>One</h1>" }]);
    const changed = await studioBuildManifest(project, [{ name: "index.html", html: "<h1>Two</h1>" }]);
    expect(manifest.sourceRevisionId).toMatch(/^[a-f0-9]{64}$/);
    expect(manifest.outputs[0]).toMatchObject({ path: "dist/index.html", sha256: expect.stringMatching(/^[a-f0-9]{64}$/) });
    expect(changed.sourceRevisionId).toBe(manifest.sourceRevisionId);
    expect(changed.buildId).not.toBe(manifest.buildId);
  });
});
