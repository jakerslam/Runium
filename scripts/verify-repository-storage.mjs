// Replay tracked, non-sensitive local repository files through the browser import and storage APIs.
import { execFileSync } from "node:child_process";
import { readFile, lstat } from "node:fs/promises";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { chromium } from "@playwright/test";
import { zipSync } from "fflate";
import { isExcludedByDefaultDir, isSensitiveConfigPath } from "../src/runtime/codeStudioImportPolicy.ts";

const origin = process.env.RUNIUM_BENCH_URL ?? "http://127.0.0.1:5491";
const browser = await chromium.launch();
const results = [];
try {
  for (const argument of process.argv.slice(2)) {
    const separator = argument.indexOf("=");
    if (separator < 1) throw new Error("Expected name=directory");
    const name = argument.slice(0, separator), directory = resolve(argument.slice(separator + 1));
    let paths;
    try { paths = execFileSync("git", ["-C", directory, "ls-files", "-z"], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }).split("\0").filter(Boolean); }
    catch { results.push({ name, status: "checkout unavailable" }); continue; }
    let retainedBytes = 0, retainedCount = 0;
    for (const path of paths) {
      if (isExcludedByDefaultDir(path) || isSensitiveConfigPath(path)) continue;
      const info = await lstat(resolve(directory, path)).catch(() => null);
      if (info?.isFile()) { retainedBytes += info.size; retainedCount++; }
    }
    if (retainedBytes > 256 * 1024 * 1024 || retainedCount > 12000) {
      results.push({ name, status: "exceeds import limits", tracked: paths.length, retainedCount, retainedBytes });
      continue;
    }
    const entries = {}, hashes = {}, excluded = [];
    let bytes = 0;
    for (const path of paths) {
      if (isExcludedByDefaultDir(path) || isSensitiveConfigPath(path)) { excluded.push(path); continue; }
      const info = await lstat(resolve(directory, path)).catch(() => null);
      if (!info?.isFile()) { excluded.push(path); continue; }
      const body = await readFile(resolve(directory, path));
      entries[path] = body;
      hashes[path] = createHash("sha256").update(body).digest("hex");
      bytes += body.length;
    }
    const archive = zipSync(entries, { level: 1 });
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await page.route(origin + "/repository-replay", route => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Repository replay</title>" }));
      await page.goto(origin + "/repository-replay");
      const result = await page.evaluate(async ({ archive, hashes, name }) => {
        const { readStudioArchive } = await import("/src/components/Utilities/codeStudioProjectImports.ts");
        const storage = await import("/src/components/Utilities/codePlaygroundStorage.ts");
        const started = performance.now();
        const imported = await readStudioArchive(new File([Uint8Array.from(atob(archive), c => c.charCodeAt(0))], name + ".zip"));
        const importMs = Math.round(performance.now() - started);
        const project = { id: crypto.randomUUID(), name, files: imported.files, folders: imported.folders, packages: [] };
        const saveStart = performance.now();
        await storage.saveSandboxProjects([project]);
        const saveMs = Math.round(performance.now() - saveStart);
        const reloadStart = performance.now();
        const loaded = await storage.loadLibraryProject(project.id);
        const reloadMs = Math.round(performance.now() - reloadStart);
        const mismatches = [];
        for (const file of loaded.files) {
          const data = /^data:[^,]*;base64,/.test(file.content)
            ? Uint8Array.from(atob(file.content.slice(file.content.indexOf(",") + 1)), c => c.charCodeAt(0))
            : new TextEncoder().encode(file.content);
          const digest = await crypto.subtle.digest("SHA-256", data);
          const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
          if (hash !== hashes[file.name]) mismatches.push(file.name);
        }
        const file = loaded.files.find(f => !f.content.startsWith("data:") && f.content.length > 0);
        if (!file) throw new Error("No editable file");
        const baseline = { ...loaded, files: loaded.files.map(f => ({ ...f })) };
        file.content += "\n";
        await storage.saveSandboxProjects([loaded], [baseline]);
        const recovered = await storage.loadLibraryProject(project.id);
        return { importMs, saveMs, reloadMs, files: loaded.files.length, mismatches,
          missing: Object.keys(hashes).filter(path => !loaded.files.some(f => f.name === path)),
          editPersisted: recovered.files.find(f => f.id === file.id)?.content === file.content };
      }, { archive: Buffer.from(archive).toString("base64"), hashes, name });
      results.push({ name, tracked: paths.length, excluded: excluded.length, bytes, archiveBytes: archive.length, ...result });
    } catch (error) {
      results.push({ name, tracked: paths.length, excluded: excluded.length, bytes, error: String(error) });
    } finally { await context.close(); }
    console.error("Replayed", name);
  }
  console.log(JSON.stringify({ scope: "Tracked local regular files excluding generated directories and sensitive configuration. Browser API import, byte verification, edit and reload. No code execution.", results }, null, 2));
} finally { await browser.close(); }
