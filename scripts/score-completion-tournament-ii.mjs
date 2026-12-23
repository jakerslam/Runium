import { readFile, writeFile } from "node:fs/promises";
const dir = "benchmarks/local-completion/results/";
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const reports = [];
for (const model of ["starcoder", "smol", "qwen"]) {
  const data = JSON.parse(await readFile(dir + model + "-wasm-q8-128-8.json", "utf8"));
  const score = rows => ({
    count: rows.length, exact: rows.filter(r => r.suggestion.trim() === r.expected.trim()).length,
    expectedPrefix: rows.filter(r => r.expectedMatch).length,
    syntaxValid: rows.filter(r => r.syntaxValid === true).length,
    syntaxChecked: rows.filter(r => r.syntaxValid !== null).length,
    meanCorrectionCharacters: Math.round(rows.reduce((n, r) => n + distance(r.suggestion.trim(), r.expected.trim()), 0) / rows.length * 10) / 10,
  });
  reports.push({ model, loadMs: data.loadMs, p50Ms: data.p50Ms, p95Ms: data.p95Ms, peakBrowserRssBytes: data.peakBrowserRssBytes,
    ...score(data.rows), languages: Object.fromEntries([...new Set(data.rows.map(r => r.language))].map(language => [language, score(data.rows.filter(r => r.language === language))])) });
}
await writeFile(dir + "tournament-ii-scores.json", JSON.stringify(reports, null, 2));
console.log(JSON.stringify(reports.map(({ languages, ...summary }) => summary), null, 2));
