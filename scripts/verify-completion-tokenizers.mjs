import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
const samples = ["const user = { name: 'Ada' };\nuser.", "def square(x):\n    return x * x", "<|fim_prefix|>a.<|fim_suffix|>();<|fim_middle|>", "<fim_prefix>value.<fim_suffix>;<fim_middle>", "café 🐍\n  return "];
const reference = JSON.parse(execFileSync("python3", ["scripts/verify-completion-tokenizers.py"], { input: JSON.stringify(samples), encoding: "utf8", maxBuffer: 1024 * 1024 }));
const context = await chromium.launchPersistentContext(process.env.RUNIUM_BENCH_PROFILE || "/tmp/runium-local-completion-benchmark-profile", { headless: true });
try {
  const page = await context.newPage();
  await page.goto(process.env.RUNIUM_BENCH_URL || "http://127.0.0.1:5223/benchmarks/local-completion/index.html");
  const browser = await page.evaluate(async samples => {
    const { probe } = await import("/benchmarks/local-completion/tokenizer-probe.ts");
    return Object.fromEntries(await Promise.all(["starcoder", "qwen", "smol"].map(async model => [model, await probe(model, samples)])));
  }, samples);
  const result = Object.fromEntries(Object.keys(browser).map(model => [model, {
    referenceMatches: browser[model].map((r, i) => JSON.stringify(r.ids) === JSON.stringify(reference[model].official[i].ids)),
    onnxTokenizerMatches: browser[model].map((r, i) => JSON.stringify(r.ids) === JSON.stringify(reference[model].onnx[i].ids)),
    decodeMatches: browser[model].map((r, i) => r.decoded === reference[model].onnx[i].decoded),
    specialTokens: reference[model].specialTokens,
  }]));
  await writeFile("benchmarks/local-completion/results/tokenizer-autopsy-iii.json", JSON.stringify({ samples, result }, null, 2));
  console.log(JSON.stringify(result));
} finally { await context.close(); }
