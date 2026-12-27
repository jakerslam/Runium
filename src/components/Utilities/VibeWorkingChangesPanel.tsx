import React, { useEffect, useState } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { readVibeWorkingChanges, type VibeWorkingChange } from "../../runtime/vibeWorkingChanges";
import { compareStudioText, type StudioDiffLine } from "../../runtime/codeStudioDiff";

export function VibeWorkingChangesPanel({ project, onOpenFile }: {
  project: SandboxProject;
  onOpenFile: (path: string) => void;
}) {
  const [changes, setChanges] = useState<VibeWorkingChange[] | null | undefined>(undefined);
  const [selected, setSelected] = useState<string | null>(null);
  const [diff, setDiff] = useState<StudioDiffLine[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(() => {
      void readVibeWorkingChanges(project).then(result => { if (live) { setChanges(result); setError(""); } })
        .catch(reason => { if (live) { setChanges(null); setError(reason instanceof Error ? reason.message : "Could not inspect Git changes."); } });
    }, 300);
    return () => { live = false; window.clearTimeout(timer); };
  }, [project.id, project.files]);
  useEffect(() => {
    let live = true;
    setDiff(null);
    if (!selected) return;
    void (async () => {
      try {
        const repo = await (await import("../../runtime/codeStudioGit")).openStudioGit(project);
        const before = await repo.headFile(selected);
        const file = project.files.find(item => item.name === selected);
        if (file?.content.startsWith("data:")) throw new Error("Binary changes cannot be displayed as text.");
        const text = before ? new TextDecoder("utf-8", { fatal: true }).decode(before) : "";
        const after = file?.content ?? "";
        if (text.length + after.length > 200_000) throw new Error("Diff exceeds the 200,000 character limit.");
        if (live) setDiff(compareStudioText(text, after));
      } catch (reason) { if (live) setError(reason instanceof Error ? reason.message : "Could not read diff."); }
    })();
    return () => { live = false; };
  }, [selected, project.id, project.files]);
  return <section className="rn-vibe-working-changes" aria-label="Git working changes">
    <header className="rn-inspector-header"><strong>Working changes</strong></header>
    {error && <p role="alert">{error}</p>}
    {changes === undefined ? <p>Inspecting Git…</p> : changes === null ? <div className="rn-inspector-empty"><strong>No Git baseline</strong><p>Create an initial commit to compare working changes.</p></div> :
      !changes.length ? <p>No working changes relative to HEAD.</p> : changes.map(change => <article key={change.path}>
        <button type="button" className="rn-vibe-working-row" aria-expanded={selected === change.path}
          onClick={() => { setError(""); setSelected(selected === change.path ? null : change.path); }}>
          <small>{change.kind}</small><span>{change.previousPath ? change.previousPath + " → " : ""}{change.path}</span>
        </button>
        {selected === change.path && <>
          {change.kind !== "deleted" && <button type="button" onClick={() => onOpenFile(change.path)}>Open source</button>}
          {diff ? <pre aria-label={"Git diff for " + change.path}>{diff.slice(0, 1000).map((line, i) =>
            <span key={i} className={"is-" + line.kind}>{line.kind === "added" ? "+" : line.kind === "removed" ? "−" : " "} {line.text}{"\n"}</span>)}
            {diff.length > 1000 && "… Diff truncated for display."}</pre> : !error && <p>Loading diff…</p>}
        </>}
      </article>)}
  </section>;
}
