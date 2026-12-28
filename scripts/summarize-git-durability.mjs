import { readFileSync } from "node:fs";

for (const file of process.argv.slice(2)) {
  const report = JSON.parse(readFileSync(file, "utf8"));
  for (const suite of report.suites) for (const spec of suite.specs ?? []) for (const test of spec.tests) for (const result of test.results) {
    for (const attachment of result.attachments ?? []) {
      if (!attachment.body) continue;
      let events;
      try { events = JSON.parse(Buffer.from(attachment.body, "base64").toString()); } catch { continue; }
      if (!Array.isArray(events)) continue;
      const groups = [];
      let group;
      for (const event of events) {
        if (event.phase === "preparing") { group = []; groups.push(group); }
        group?.push(event);
      }
      const samples = groups.filter(items => items.some(e => e.phase === "persisting") && items.at(-1)?.phase === "completed").map(items => {
        const compute = items.find(e => e.phase === "persisting").elapsedMs;
        const total = items.at(-1).elapsedMs;
        return { total, prepareAndCompute: compute, persist: total - compute };
      });
      if (!samples.length) continue;
      const summary = { test: spec.title, attachment: attachment.name, samples: samples.length };
      for (const key of ["total", "prepareAndCompute", "persist"]) {
        const values = samples.map(s => s[key]).sort((a, b) => a - b);
        summary[key] = {
          medianMs: (values[Math.floor((values.length - 1) / 2)] + values[Math.ceil((values.length - 1) / 2)]) / 2,
          p95Ms: values[Math.ceil(values.length * .95) - 1],
          worstMs: values.at(-1),
        };
      }
      console.log(JSON.stringify(summary));
    }
  }
}
