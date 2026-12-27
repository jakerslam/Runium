import React, { useMemo } from "react";

type Change = { path: string; op: string };

// Historical responses have no reliable before-image. Show only the original
// proposed content, without offering approval or applying any operation.
export function VibeHistoricalProposal({ changes, payload }: { changes: Change[]; payload?: string }) {
  const entries = useMemo(() => {
    try {
      const parsed = JSON.parse(payload ?? "") as { changes?: unknown };
      return Array.isArray(parsed.changes) ? parsed.changes as { content?: unknown; to?: unknown }[] : [];
    } catch { return []; }
  }, [payload]);
  return <details className="rn-vibe-payload">
    <summary>Suggested file operations · {changes.length} {changes.length === 1 ? "file" : "files"}</summary>
    <ul>{changes.map((change, index) => {
      const entry = entries[index];
      return <li key={change.path + ":" + index}>
        <details>
          <summary><span>{change.op}</span> {change.path}</summary>
          {typeof entry?.content === "string" ? <pre aria-label={"Proposed content for " + change.path}>{entry.content}</pre> :
            <p>{typeof entry?.to === "string" ? "Rename to " + entry.to : "No file content in this operation."}</p>}
        </details>
      </li>;
    })}</ul>
    <details><summary>View raw response</summary><pre>{payload}</pre></details>
  </details>;
}
