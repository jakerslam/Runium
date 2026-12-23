import { chromium } from "@playwright/test";
import { cases as originalCases } from "../benchmarks/local-completion/cases.mjs";
import { tournamentCases } from "../benchmarks/local-completion/tournament-ii-cases.mjs";
const cases = process.env.RUNIUM_BENCH_TOURNAMENT_II === "1" ? [...originalCases, ...tournamentCases] : originalCases;
import { execFileSync, spawnSync } from "node:child_process";
import ts from "typescript";
import postcss from "postcss";
import { mkdir, writeFile } from "node:fs/promises";
const model = ["smol", "qwen"].includes(process.argv[2]) ? process.argv[2] : "starcoder";
const backend = process.argv[3] === "webgpu" ? "webgpu" : "wasm";
const budget = Number(process.argv[4] || 256);
const maxNewTokens = Number(process.argv[5] || 8);
const dtype = ["q4", "q8", "fp16", "q4f16"].includes(process.argv[6]) ? process.argv[6] : "q4";
const sample = Number(process.env.RUNIUM_BENCH_SAMPLE || 0);
const strategy = ["expression", "declarations"].includes(process.env.RUNIUM_CONTEXT_STRATEGY) ? process.env.RUNIUM_CONTEXT_STRATEGY : "nearby";
const holdout = process.env.RUNIUM_BENCH_HOLDOUT === "1";
const corpus = holdout ? (await import("../benchmarks/local-completion/holdout-iii.mjs")).holdout : cases;
const selectedCases = sample > 0 ? Array.from({ length: Math.min(sample, corpus.length) }, (_, i) => corpus[Math.floor(i * corpus.length / Math.min(sample, corpus.length))])
  : process.env.RUNIUM_BENCH_CASE_LIMIT ? corpus.slice(0, Number(process.env.RUNIUM_BENCH_CASE_LIMIT)) : corpus;
const longContext = process.env.RUNIUM_BENCH_LONG_CONTEXT === "1";
const context = await chromium.launchPersistentContext(process.env.RUNIUM_BENCH_PROFILE || "/tmp/runium-local-completion-benchmark-profile", { headless: true });
const browser = context.browser();
if (!browser) throw Error("Chromium browser unavailable.");
const cdp = await browser.newBrowserCDPSession();
const memory = async () => {
  try {
    const { processInfo } = await cdp.send("SystemInfo.getProcessInfo");
    const pids = processInfo.map(p => String(p.id)).join(",");
    const rss = execFileSync("ps", ["-o", "rss=", "-p", pids], { encoding: "utf8" });
    return rss.trim().split(/\s+/).reduce((sum, value) => sum + Number(value), 0) * 1024;
  } catch { return null; }
};
let peak = 0;
const baseline = await memory();
const sampler = setInterval(() => { void memory().then(value => { peak = Math.max(peak, value ?? 0); }); }, 1000);
const page = await context.newPage();
await page.exposeFunction("benchmarkOffline", async () => { await context.setOffline(true); });
try {
  await page.goto(process.env.RUNIUM_BENCH_URL || "http://127.0.0.1:5213/benchmarks/local-completion/index.html", { waitUntil: "domcontentloaded" });
  const result = await page.evaluate(async ({ cases, model, backend, budget, maxNewTokens, dtype, longContext, strategy }) => {
    const { selectCompletionContext } = await import("/src/runtime/studioCompletionContext.ts");
    const worker = new Worker("/src/runtime/localCompletion.worker.ts", { type: "module" });
    let lastProgress = 0;
    const call = (request, timeout = 600000) => new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("Worker timed out")), timeout);
      worker.onerror = event => { clearTimeout(timer); reject(Error(event.message)); };
      worker.onmessage = ({ data }) => {
        if (data.type === "progress") { lastProgress = Date.now(); return; }
        clearTimeout(timer);
        if (data.type === "error") reject(Error(data.message)); else resolve(data);
      };
      worker.postMessage(request);
    });
    try {
      const start = performance.now();
      const ready = await call({ type: "load", model, backend, dtype, download: true });
      const loadMs = performance.now() - start;
      await window.benchmarkOffline();
      const offline = await call({ type: "suggest", id: -1, context: { language: "python", prefix: "def square(x):\n    return ", suffix: "", tokens: budget, maxNewTokens } }, 120000);
      const rows = [];
      for (let i = 0; i < cases.length; i++) {
        const item = cases[i];
        const padding = longContext ? ("// previous context and local identifiers\n".repeat(160)) : "";
        const context = { language: item.language, prefix: padding + item.prefix, suffix: item.suffix, tokens: budget, maxNewTokens };
        const answer = await call({ type: "suggest", id: i, context }, 120000);
        rows.push({ ...item, suggestion: answer.text, milliseconds: answer.milliseconds });
      }
      return { loadMs, initializationMs: ready.milliseconds, rows, lastProgress, offlineVerified: typeof offline.text === "string" };
    } finally { worker.terminate(); }
  }, { cases: selectedCases, model, backend, budget, maxNewTokens, dtype, longContext });
  const times = result.rows.map(row => row.milliseconds).sort((a,b) => a-b);
  function valid(source, language) {
    try {
      if (language === "javascript" || language === "typescript") {
        const file = ts.createSourceFile(language === "typescript" ? "test.tsx" : "test.js", source, ts.ScriptTarget.Latest, true, language === "typescript" ? ts.ScriptKind.TSX : ts.ScriptKind.JS);
        return file.parseDiagnostics.length === 0;
      }
      if (language === "css") { postcss.parse(source); return true; }
      if (language === "python") {
        const compiled = spawnSync("python3", ["-c", "import sys; compile(sys.stdin.read(), '<benchmark>', 'exec')"], { input: source });
        return compiled.error ? null : compiled.status === 0;
      }
    } catch { return false; }
    return null;
  }
  const rows = result.rows.map(row => {
    const normalized = row.suggestion.trim();
    const expected = row.expected.trim();
    let common = 0;
    while (common < normalized.length && common < expected.length && normalized[common] === expected[common]) common++;
    const baselineValid = valid(row.prefix + row.expected + row.suffix, row.language);
    const syntaxValid = baselineValid ? valid(row.prefix + row.suggestion + row.suffix, row.language) : null;
    const identifiers = new Set(row.prefix.match(/[A-Za-z_$][\w$]*/g) ?? []);
    const usedIdentifiers = [...new Set(row.suggestion.match(/[A-Za-z_$][\w$]*/g) ?? [])].filter(word => identifiers.has(word));
    return { ...row, matchingPrefixCharacters: common, expectedMatch: normalized.startsWith(expected), syntaxValid, usedIdentifiers,
      repeatedLines: new Set(row.suggestion.split("\n")).size < row.suggestion.split("\n").length };
  });
  const report = { model, backend, dtype, budget, maxNewTokens, longContext, strategy, holdout, browser: browser.version(), platform: process.platform, baselineBrowserRssBytes: baseline,
    peakBrowserRssBytes: peak || null, offlineVerified: result.offlineVerified, loadMs: result.loadMs, initializationMs: result.initializationMs,
    p50Ms: times[Math.ceil(times.length*.5)-1], p95Ms: times[Math.ceil(times.length*.95)-1],
    expectedMatches: rows.filter(row => row.expectedMatch).length, rows };
  await mkdir("benchmarks/local-completion/results", { recursive: true });
  await writeFile(`benchmarks/local-completion/results/${model}-${backend}-${dtype}-${budget}-${maxNewTokens}${longContext ? "-long" : ""}${sample ? "-sample" + sample : ""}${strategy !== "nearby" ? "-" + strategy : ""}${holdout ? "-holdout" : ""}.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ model, backend, budget, loadMs: report.loadMs, p50Ms: report.p50Ms, p95Ms: report.p95Ms, expectedMatches: report.expectedMatches, peakBrowserRssBytes: peak }));
} finally { clearInterval(sampler); await context.close(); }
