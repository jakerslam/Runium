import React, { useEffect, useRef, useState } from "react";
import type { IdeFile } from "./codePlaygroundHelpers";
import type { SandboxSnapshot } from "./codePlaygroundStorage";
import { compareStudioText } from "../../runtime/codeStudioDiff";

export function StudioFileHistoryDialog({ file, snapshots, restore, close }: {
  file: IdeFile; snapshots: SandboxSnapshot[]; restore(content: string, expected: string): Promise<void>; close(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const versions = snapshots.flatMap(snapshot => {
    const previous = snapshot.project.files.find(item => item.id === file.id);
    return previous && !previous.content.startsWith("data:") ? [{ snapshot, content: previous.content }] : [];
  });
  const version = versions.find(item => item.snapshot.id === selected);
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  return <dialog ref={dialog} className="runium-workflows-dialog" aria-label="Local file history" onCancel={event => { event.preventDefault(); close(); }}>
    <header><h2>Local history</h2><button className="cp-btn" onClick={close}>Close</button></header>
    <p>{file.name}</p>
    {!versions.length && <p>No saved versions for this file.</p>}
    {versions.map(({ snapshot }) => <button className="cp-btn" key={snapshot.id} aria-pressed={selected === snapshot.id} onClick={() => setSelected(snapshot.id)}>
      {snapshot.label || "Snapshot"} · {new Date(snapshot.createdAt).toLocaleString()}
    </button>)}
    {version && <>
      <pre>{compareStudioText(version.content, file.content).map((line, index) => <span key={index} style={{ display: "block", color: line.kind === "added" ? "#269b62" : line.kind === "removed" ? "#db5656" : "inherit" }}>
        {line.kind === "added" ? "+ " : line.kind === "removed" ? "- " : "  "}{line.text}
      </span>)}</pre>
      <button className="cp-btn" disabled={busy || version.content === file.content} onClick={() => {
        setBusy(true);
        void restore(version.content, file.content).then(close).catch(reason => setError(reason instanceof Error ? reason.message : "Restore failed.")).finally(() => setBusy(false));
      }}>Restore this version</button>
    </>}
    {error && <p role="alert">{error}</p>}
  </dialog>;
}
