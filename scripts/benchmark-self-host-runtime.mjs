// Replays the production importer in Chromium against a pinned Runium source archive.
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { createServer } from "vite";

import { tmpdir } from "node:os";
import path from "node:path";
import { decodeFiles } from "../experimental/native-runtime/workspace.mjs";
import { validatePackageInputs } from "../experimental/native-runtime/installPolicy.mjs";

const dir = await mkdtemp(path.join(tmpdir(), "runium-self-host-bench-"));
const archive = path.join(dir, "runium.zip");
const revision = execFileSync("git", ["rev-parse", process.env.RUNIUM_IMPORT_REVISION || "HEAD"], { encoding: "utf8" }).trim();
let server, browser;
try {
  execFileSync("git", ["archive", "--format=zip", "--output=" + archive, revision]);
  server = await createServer({
    root: process.cwd(),
    server: { host: "127.0.0.1", port: 0, strictPort: false },
    plugins: [{ name: "self-host-archive", configureServer(vite) {
      vite.middlewares.use("/self-host-source.zip", (_req, res) => {
        res.writeHead(200, { "Content-Type": "application/zip" });
        createReadStream(archive).pipe(res);
      });
      vite.middlewares.use("/self-host-benchmark", (_req, res) => {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end("<!doctype html><title>Runium import benchmark</title>");
      });
    } }],
  });
  await server.listen();
  const origin = "http://127.0.0.1:" + server.httpServer.address().port;
  const archiveUrl = "/self-host-source.zip";
  browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(origin + "/self-host-benchmark");
  const result = await page.evaluate(async archiveUrl => {
    const { importPlayground } = await import("/src/components/Utilities/playgroundImport.ts");
    const response = await fetch(archiveUrl);
    const file = new File([await response.blob()], "runium.zip", { type: "application/zip" });
    const measure = async profile => {
      const start = performance.now();
      try {
        const project = await importPlayground(file, profile);
        return { status: "imported", milliseconds: Math.round(performance.now() - start),
          count: project.files.length, entry: project.entryFile ?? null,
          names: project.files.map(f => f.name), contentCharacters: project.files.reduce((n, f) => n + f.content.length, 0),
          heapBytes: performance.memory?.usedJSHeapSize ?? null };
      } catch (error) {
        return { status: "failed", milliseconds: Math.round(performance.now() - start), error: String(error.message) };
      }
    };
    const full = await measure("full");
    const source = await measure("source");
    return { full, source };
  }, archiveUrl);
  const names = result.source.names || [];
  let native;
  try { decodeFiles(names.map(name => ({ name, content: "" }))); native = "accepted"; }
  catch (error) { native = error.message; }
  let policy;
  const pkg = await readFile("package.json");
  const lock = await readFile("pnpm-lock.yaml");
  try {
    await validatePackageInputs(process.cwd(), new Map([["package.json", { bytes: pkg }], ["pnpm-lock.yaml", { bytes: lock }]]), "pnpm");
    policy = "accepted";
  } catch (error) { policy = error.message; }
  delete result.full.names;
  delete result.source.names;
  const report = { revision, archiveBytes: (await stat(archive)).size, ...result,
    nativeWorkspacePreflight: native, nativePackagePolicy: policy,
    limitations: ["Native file count check uses imported paths with empty contents because the count guard runs first.",
      "Heap is a point-in-time browser estimate, not peak memory.", "No native process or package installation was started."] };
  const output = process.env.RUNIUM_BENCH_REPORT;
  if (output) await writeFile(output, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report, null, 2));
} finally { await browser?.close(); await server?.close(); await rm(dir, { recursive: true, force: true }); }
