import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { cases } from "../benchmarks/local-completion/cases.mjs";
import { tournamentCases } from "../benchmarks/local-completion/tournament-ii-cases.mjs";
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(process.env.RUNIUM_BENCH_URL || "http://127.0.0.1:5214/benchmarks/local-completion/index.html");
  const rows = await page.evaluate(async items => (await import("/benchmarks/local-completion/deterministic.ts")).deterministic(items), [...cases, ...tournamentCases]);
  const report = { method: "CodeMirror language completion labels, exact first-token lookup. Not semantic correctness or human acceptance.", count: rows.length, tokenFound: rows.filter(row => row.tokenFound).length, rows };
  await writeFile("benchmarks/local-completion/results/deterministic-ii.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ count: report.count, tokenFound: report.tokenFound }));
} finally { await browser.close(); }
