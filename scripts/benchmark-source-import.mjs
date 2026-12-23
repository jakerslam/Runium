import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
const dir = await mkdtemp(path.join(os.tmpdir(), "runium-import-bench-"));
const archive = path.join(dir, "runium.zip");
const browser = await chromium.launch();
try {
  execFileSync("git", ["archive", "--format=zip", "--output=" + archive, process.env.RUNIUM_IMPORT_REVISION || "df4fdec7be8a23e87d64ff2889f45fc37607883f"]);
  const bytes = await readFile(archive);
  const page = await browser.newPage();
  await page.goto(process.env.RUNIUM_BENCH_URL || "http://127.0.0.1:5223/");
  const result = await page.evaluate(async encoded => {
    const { importPlayground } = await import("/src/components/Utilities/playgroundImport.ts");
    const file = new File([Uint8Array.from(atob(encoded), c => c.charCodeAt(0))], "runium.zip");
    let standard;
    try { await importPlayground(file); standard = "passed"; } catch (error) { standard = error.message; }
    const start = performance.now();
    const project = await importPlayground(file, "source");
    return { standard, files: project.files.length, milliseconds: Math.round(performance.now() - start),
      heapBytesAfter: performance.memory?.usedJSHeapSize ?? null,
      sourcePresent: project.files.some(f => f.name === "src/runtime/runiumMcpWorkspace.ts") };
  }, bytes.toString("base64"));
  const report = { ...result, archiveBytes: bytes.length };
  await writeFile("benchmarks/mcp-tournament-iii/source-import.json", JSON.stringify(report, null, 2));
  console.log(report);
} finally { await browser.close(); await rm(dir, { recursive: true, force: true }); }
