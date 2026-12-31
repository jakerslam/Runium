import { describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { writeStudioLargeArchive } from "./codeStudioLargeArchive";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

type Files = SandboxProject["files"];
async function archive(files: Files, folders: string[] = []) {
  const chunks: Uint8Array[] = [];
  await writeStudioLargeArchive(files, folders, chunk => chunks.push(chunk.slice()));
  const result = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.length; }
  return result;
}
const file = (name: string, content: string): Files[number] => ({ id: name, name, lang: "js", content });

describe("large source ZIP", () => {
  it("round trips more than 3,213 files, binary data, Unicode, BOM and folders", async () => {
    const files = Array.from({ length: 3213 }, (_, i) => file(`src/module-${i}.ts`, `export const n = ${i};\n`));
    files.push(file("assets/é.png", "data:image/png;base64,AAH+/w=="), file("src/日本語.txt", "\uFEFFhello 🌍"), file(".env", "SECRET"));
    const entries = unzipSync(await archive(files, ["empty"]));
    expect(Object.keys(entries)).toHaveLength(3216);
    expect(strFromU8(entries["src/module-3212.ts"]!)).toBe(files[3212]!.content);
    expect([...entries["assets/é.png"]!]).toEqual([0, 1, 254, 255]);
    expect([...entries["src/日本語.txt"]!].slice(0, 3)).toEqual([239, 187, 191]);
    expect(entries["empty/"]).toBeDefined();
    expect(entries[".env"]).toBeUndefined();
  }, 30_000);
  it("rejects unsafe, ambiguous and invalid binary paths without returning an archive", async () => {
    await expect(archive([{ ...file("unloaded.ts", ""), unloaded: true }])).rejects.toThrow("not fully loaded");
    await expect(archive([file("dir/file:stream", "x")])).rejects.toThrow("Invalid archive path");
    await expect(archive([file("a", "x"), file("a/b", "y")])).rejects.toThrow("conflicts with a directory");
    await expect(archive([file("../escape", "x")])).rejects.toThrow("Invalid archive path");
    await expect(archive([file("a.txt", "x"), file("A.txt", "y")])).rejects.toThrow("Conflicting");
    await expect(archive([file("asset.png", "data:image/png;base64,!!")])).rejects.toThrow();
  });
  it("retains a bounded file count", async () => {
    const files = Array.from({ length: 20001 }, (_, i) => file(`file-${i}`, ""));
    await expect(archive(files)).rejects.toThrow("20,000");
  });
});
