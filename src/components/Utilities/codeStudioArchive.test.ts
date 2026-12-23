import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { readCodeArchive, sourceProfilePath } from "./codeStudioArchive";
function archive(entries: Record<string, string>) {
  const bytes = zipSync(Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, strToU8(v)])));
  return new File([bytes as Uint8Array<ArrayBuffer>], "source.zip");
}
describe("source archive profile", () => {
  it("preserves source paths and excludes generated files and secrets", async () => {
    const entries = await readCodeArchive(archive({ "src/a.ts": "export {}", "node_modules/a.js": "x", "dist/a.js": "x", ".env": "secret", "assets/a.png": "x", "runium.workflows.json": "{}" }), "source");
    expect(Object.keys(entries).sort()).toEqual(["runium.workflows.json", "src/a.ts"]);
    expect(sourceProfilePath("src/.private/key.ts")).toBe(false);
  });
  it("allows a bounded larger source tree and rejects traversal even when filtered", async () => {
    const entries = Object.fromEntries(Array.from({ length: 520 }, (_, i) => [`src/file${i}.ts`, "export {};"]));
    await expect(readCodeArchive(archive(entries))).rejects.toThrow("512");
    expect(Object.keys(await readCodeArchive(archive(entries), "source"))).toHaveLength(520);
    await expect(readCodeArchive(archive({ "../secret.bin": "x" }), "source")).rejects.toThrow("Unsafe");
  });
});
