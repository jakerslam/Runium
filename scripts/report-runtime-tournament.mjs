import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const [directory, output] = process.argv.slice(2);
if (!directory || !output) throw new Error("Usage: node scripts/report-runtime-tournament.mjs <results-directory> <report.md>");
const records = await Promise.all((await readdir(directory)).filter(name => name.endsWith(".json"))
  .map(async name => JSON.parse(await readFile(join(directory, name), "utf8"))));
records.sort((a, b) => a.repo.localeCompare(b.repo));
const yes = value => value ? "yes" : "—";
const rows = records.map(({ repo, sha, steps: s = {}, blockedRequests = [], error }) => {
  const classification = error ? "incomplete replay" : s.editedPreview === "visible" ? "partial" : "unverified";
  const exported = s.export ? (s.export.missing ? `${s.export.missing} omitted` : "checked") : "—";
  return `| [${repo}](https://github.com/${repo}/tree/${sha}) | ${yes(s.editedPreview === "visible")} | ${s.functionality?.status ?? "—"} | ${exported} | ${yes(s.reloadSource === "edited source rendered after reload")} | ${blockedRequests.length} | ${classification} |`;
});
const report = `# Runtime compatibility replay

Generated from the pinned [corpus](compatibility-corpus.json) using
\`scripts/report-runtime-tournament.mjs\`. Each project was imported through
the UI in an isolated Chromium context. External requests were blocked.
A visible preview alone does not establish project identity. The edited column
requires a unique source marker in the preview. Export omissions can include
intentionally excluded secret paths. A checked export is compared with the
original archive, with the edited file expected to differ.

The task column reports only defined application-specific tasks. Missing tasks,
unavailable network services, framework tooling and full lifecycle coverage
prevent a fully compatible classification. No weighted score is assigned where
criteria are unverified. These observations do not establish mobile support.

| Project | Edited preview | Task | Export comparison | Edited source after reload | Blocked origins | Classification |
| --- | --- | --- | --- | --- | ---: | --- |
${rows.join("\n")}

Total attempts: ${records.length}. Verified edited previews: ${records.filter(r => r.steps?.editedPreview === "visible").length}.
`;
await writeFile(output, report);
