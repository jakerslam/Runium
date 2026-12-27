import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

test("local Code Mode deterministic tournament", async ({ page }) => {
  test.skip(!process.env.RUNIUM_CODE_MODE_CORPUS, "Set RUNIUM_CODE_MODE_CORPUS to a JSON map of local repositories.");
  test.setTimeout(600000);
  const corpus = JSON.parse(process.env.RUNIUM_CODE_MODE_CORPUS!) as Record<string, string>;
  const results: unknown[] = [];
  for (const [name, root] of Object.entries(corpus)) {
    const git = (...args: string[]) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8", maxBuffer: 20_000_000, env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" } });
    const paths = git("ls-files", "-z").split("\0").filter(p =>
      /\.(?:[cm]?[jt]sx?|py|json)$/i.test(p) && !p.split("/").some(x => x.startsWith(".") || /secret|credential|token|private|node_modules|lock/i.test(x)));
    const files: { id: string; name: string; lang: string; content: string }[] = [];
    let bytes = 0;
    for (const path of paths.sort()) {
      let content: string;
      try { content = readFileSync(join(root, path), "utf8"); } catch { continue; }
      if (content.length > 32000 || /-----BEGIN .*PRIVATE KEY|\b(?:sk-|AIza|gh[pousr]_)[\w-]{20,}/.test(content)) continue;
      if (bytes + content.length > 750000 || files.length >= 100) break;
      bytes += content.length;
      files.push({ id: "f" + files.length, name: path, lang: /\.tsx?$/.test(path) ? "ts" : /\.py$/.test(path) ? "py" : "js", content });
    }
    const declaration = files.flatMap(file => {
      const match = /export\s+(?:async\s+)?(?:function|class|const|interface|type)\s+([A-Za-z_$][\w$]*)/.exec(file.content)
        ?? (file.name.endsWith(".py") ? /(?:def|class)\s+([A-Za-z_]\w*)/.exec(file.content) : null);
      return match ? [{ path: file.name, symbol: match[1]!, offset: match.index + match[0].lastIndexOf(match[1]!) }] : [];
    })[0];
    if (!declaration) { results.push({ name, skipped: "No exported JS/TS declaration in bounded corpus" }); continue; }
    const history = git("log", "-5", "--format=%H %s").trim().split("\n");
    const branch = git("branch", "--show-current").trim();
    const gitRows = git("status", "--porcelain=v1", "--untracked-files=no").split("\n")
      .filter(line => line.length > 3).map(line => [line.slice(3), line.slice(0, 2)]);
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");
    const measured = await page.evaluate(async ({ name, files, declaration, history, branch, gitRows }) => {
      const load = (url: string) => import(/* @vite-ignore */ url);
      const [{ RuniumMcpWorkspace }, { makeProject }, { inspectCodeStudioArchitecture, analyzeCodeStudioProject }, { scenarios }] = await Promise.all([
        load("/src/runtime/runiumMcpWorkspace.ts"), load("/src/components/Utilities/codePlaygroundHelpers.ts"),
        load("/src/components/Utilities/codeStudioTypecheckClient.ts"), load("/benchmarks/code-mode-scenarios.mjs")
      ]);
      const project = { ...makeProject(name), files };
      const libs = location.origin + "/code-studio/typescript-libs.json";
      const host = {
        project: () => project, activeFile: () => files[0]?.id, checkpoints: async () => [],
        architecture: (sources: unknown, path: string) => inspectCodeStudioArchitecture(sources, path, libs),
        diagnostics: () => analyzeCodeStudioProject(files, libs),
        git: async (op: string) => op === "gitStatus" ? { branch, rows: gitRows } : history,
      };
      let toolEvents = 0;
      const ws = new RuniumMcpWorkspace(host, project.id, "read", () => true, () => { toolEvents++; });
      ws.setCodeModeEnabled(true);
      const rows = [];
      for (const [task, run] of scenarios) {
        if (declaration.path.endsWith(".py") && ["references", "interface impact", "subsystem", "cycles", "diagnostics", "readiness", "multi-file defect investigation"].includes(task)) {
          rows.push({ task, skipped: "TypeScript semantic or diagnostic service required." }); continue;
        }
        const row: Record<string, unknown> = { task };
        let reference: string | undefined;
        for (const mode of ["sequential", "parallel", "code"]) {
          toolEvents = 0;
          let calls = 0, chain = Promise.resolve();
          const api = new Proxy({}, { get: (_target, key) => (args: unknown) => {
            calls++;
            const call = () => ws.invoke(String(key), args);
            if (mode !== "sequential") return call();
            const result = chain.then(call); chain = result.then(() => {}, () => {}); return result;
          } });
          const start = performance.now();
          try {
            const result = mode === "code"
              ? (await ws.invoke("run_code_mode", { code: "async () => (" + run.toString() + ")(codemode," + JSON.stringify(declaration) + ")" })).result
              : await run(api, declaration);
            const serialized = JSON.stringify(result);
            if (mode === "sequential") reference = serialized;
            row[mode] = { ms: Math.round((performance.now() - start) * 10) / 10, calls: mode === "code" ? toolEvents : calls,
              chars: serialized?.length ?? 0, matches: reference === serialized };
          } catch (error) {
            row[mode] = { ms: Math.round((performance.now() - start) * 10) / 10, error: String(error).slice(0, 200) };
          }
        }
        rows.push(row);
      }
      ws.close();
      return rows;
    }, { name, files, declaration, history, branch, gitRows });
    results.push({ name, files: files.length, chars: bytes, fixtureHash: createHash("sha256").update(JSON.stringify(files)).digest("hex"), results: measured });
  }
  const output = JSON.stringify({ method: "Deterministic plans; local browser. Git history and branch are captured snapshots.", results }, null, 2);
  if (process.env.RUNIUM_CODE_MODE_OUTPUT) writeFileSync(process.env.RUNIUM_CODE_MODE_OUTPUT, output + "\n");
  else console.log(output);
  expect(results.length).toBeGreaterThan(0);
});
