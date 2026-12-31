import { it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { writeStudioLargeArchive } from "./codeStudioLargeArchive";
import { isSensitiveConfigPath } from "./codeStudioImportPolicy";
import { decodeStudioTextFile, isStudioTextFile, studioBytesToDataUrl } from "./codeStudioFileContent";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

it.skipIf(process.env.RUNIUM_LARGE_EXPORT_BENCH !== "1")("checks the tracked source snapshot with Python zipfile", async () => {
  const directory = mkdtempSync(join(tmpdir(), "runium-export-bench-"));
  try {
    const paths = execFileSync("git", ["ls-files", "-z"], { maxBuffer: 8 * 1024 * 1024 }).toString().split("\0")
      .filter(path => path && !isSensitiveConfigPath(path));
    const hashes: Record<string, string> = Object.create(null);
    const files: SandboxProject["files"] = paths.map(path => {
      const bytes = readFileSync(path);
      hashes[path] = createHash("sha256").update(bytes).digest("hex");
      let content: string;
      try { content = isStudioTextFile(path) ? decodeStudioTextFile(bytes, path) : studioBytesToDataUrl(bytes); }
      catch { content = studioBytesToDataUrl(bytes); }
      return { id: path, name: path, lang: "js", content };
    });
    const start = performance.now();
    const chunks: Buffer[] = [];
    await writeStudioLargeArchive(files, [], chunk => chunks.push(Buffer.from(chunk)));
    const elapsedMs = Math.round(performance.now() - start);
    const zip = Buffer.concat(chunks);
    writeFileSync(join(directory, "source.zip"), zip);
    writeFileSync(join(directory, "hashes.json"), JSON.stringify(hashes));
    const verified = execFileSync("python3", ["-c", `
import hashlib, json, sys, zipfile
from pathlib import Path
root = Path(sys.argv[1])
expected = json.loads((root / 'hashes.json').read_text())
with zipfile.ZipFile(root / 'source.zip') as archive:
    assert set(archive.namelist()) == set(expected), 'path inventory differs'
    for path, digest in expected.items():
        assert hashlib.sha256(archive.read(path)).hexdigest() == digest, path
print(len(expected))
`, directory]).toString().trim();
    expect(Number(verified)).toBe(files.length);
    const result = { files: files.length, zipBytes: zip.length, elapsedMs, rssMiB: Math.round(process.memoryUsage().rss / 1048576), verifier: "Python zipfile + SHA-256" };
    if (process.env.RUNIUM_LARGE_EXPORT_BENCH_OUTPUT) writeFileSync(process.env.RUNIUM_LARGE_EXPORT_BENCH_OUTPUT, JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result));
  } finally { rmSync(directory, { recursive: true, force: true }); }
}, 120_000);
