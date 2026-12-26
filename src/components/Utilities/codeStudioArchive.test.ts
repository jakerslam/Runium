import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { readCodeArchive, sourceProfilePath } from "./codeStudioArchive";
function archive(entries: Record<string, string>) {
  const bytes = zipSync(Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, strToU8(v)])));
  return new File([bytes as Uint8Array<ArrayBuffer>], "source.zip");
}
describe("repository archives", () => {
  it("preserves assets and lockfiles while excluding generated files and secrets in the source profile", async () => {
    const entries = await readCodeArchive(archive({ "src/a.ts": "export {}", "node_modules/a.js": "x", "dist/a.js": "x", ".env": "secret", "assets/a.png": "x", "package-lock.json": "{}", "runium.workflows.json": "{}" }), "source");
    expect(Object.keys(entries).sort()).toEqual(["assets/a.png", "package-lock.json", "runium.workflows.json", "src/a.ts"]);
    expect(sourceProfilePath("src/.private/key.ts")).toBe(false);
  });
  it("imports a large tree and rejects traversal even when filtered", async () => {
    const entries = Object.fromEntries(Array.from({ length: 10000 }, (_, i) => [`src/file${i}.ts`, "export {};"]));
    expect(Object.keys(await readCodeArchive(archive(entries)))).toHaveLength(10000);
    await expect(readCodeArchive(archive({ "../secret.bin": "x" }), "source")).rejects.toThrow("Unsafe");
    await expect(readCodeArchive(archive({ "src//a.ts": "x" }))).rejects.toThrow("Unsafe");
  });
  it("honors cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(readCodeArchive(archive({ "a.ts": "x" }), "full", controller.signal)).rejects.toThrow();
  });
});
