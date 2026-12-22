"use client";

import { useState } from "react";
import { CodeStudioDiffReview } from "./CodeStudioDiffReview";
import type { SandboxProject } from "./codePlaygroundHelpers";

interface Change { name: string; kind: string }

export function CodeStudioRevisionComparison({ before, after, changes }: {
  before: SandboxProject;
  after: SandboxProject;
  changes: Change[];
}) {
  const [selected, setSelected] = useState(0);
  const change = changes[selected] ?? changes[0];
  if (!change) return <div className="cp-snapshot-diff">No file changes.</div>;
  const settings = change.name === "Project settings and processor configuration";
  const previous = before.files.find(file => file.name === change.name)?.content ?? "";
  const current = after.files.find(file => file.name === change.name)?.content ?? "";
  const binary = previous.startsWith("data:") || current.startsWith("data:");
  const asSettings = ({ files: _files, ...project }: SandboxProject) => JSON.stringify(project, null, 2);
  return <section className="cp-snapshot-diff" aria-label="Revision comparison">
    <label>Changed file <select value={changes.indexOf(change)} onChange={event => setSelected(Number(event.target.value))}>
      {changes.map((item, index) => <option key={item.name} value={index}>{item.kind}: {item.name}</option>)}
    </select></label>
    {binary ? <p>Binary asset {change.kind.toLowerCase()}. Inspect the asset in the project files.</p> :
      <CodeStudioDiffReview before={settings ? asSettings(before) : previous} after={settings ? asSettings(after) : current} />}
  </section>;
}
