"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PopupHeader } from "./PopupHeader";
import { ChevronDown, ChevronUp, Columns2, List, Maximize2 } from "lucide-react";
import { compareStudioText } from "../../runtime/codeStudioDiff";

export function StudioDiffViewer({ before, after, path, isDialog = false }: { before: string; after: string; path: string; isDialog?: boolean }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const expandButton = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!dialogOpen) return;
    const previous = expandButton.current;
    dialog.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => previous?.focus();
  }, [dialogOpen]);
  const [sideBySide, setSideBySide] = useState(false);
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());
  const [current, setCurrent] = useState(0);
  const scroll = useRef<HTMLDivElement>(null);
  const rows = useMemo(() => {
    let oldLine = 0, newLine = 0, change = -1, previousChanged = false;
    return compareStudioText(before, after).map((line, index) => {
      const changed = line.kind !== "same";
      if (changed && !previousChanged) change++;
      previousChanged = changed;
      return { ...line, index, change: changed ? change : -1,
        oldLine: line.kind === "added" ? null : ++oldLine,
        newLine: line.kind === "removed" ? null : ++newLine };
    });
  }, [before, after]);
  const count = rows.reduce((n, row) => Math.max(n, row.change + 1), 0);
  const groups = useMemo(() => {
    const result: ({ kind: "row"; index: number } | { kind: "hidden"; index: number; end: number })[] = [];
    for (let i = 0; i < rows.length;) {
      if (rows[i]!.kind !== "same") { result.push({ kind: "row", index: i++ }); continue; }
      let end = i;
      while (end < rows.length && rows[end]!.kind === "same") end++;
      const start = i === 0 ? i : i + 3;
      const stop = end === rows.length ? end : end - 3;
      if (stop - start > 3 && !expanded.has(i)) {
        for (let j = i; j < start; j++) result.push({ kind: "row", index: j });
        result.push({ kind: "hidden", index: i, end: stop - start });
        for (let j = stop; j < end; j++) result.push({ kind: "row", index: j });
      } else for (let j = i; j < end; j++) result.push({ kind: "row", index: j });
      i = end;
    }
    return result;
  }, [rows, expanded]);
  const navigate = (direction: number) => {
    if (!count) return;
    const next = (current + direction + count) % count;
    setCurrent(next);
    scroll.current?.querySelector<HTMLElement>(`[data-diff-change="${next}"]`)?.scrollIntoView({ block: "nearest" });
  };
  return <section className="studio-diff-viewer" aria-label={`Diff for ${path}`}>
    <header>
      <strong>{path}</strong><span>{count ? `${count} change${count === 1 ? "" : "s"}` : "No changes"}</span>
      <button type="button" aria-label="Previous change" title="Previous change" disabled={!count} onClick={() => navigate(-1)}><ChevronUp size={14}/></button>
      <button type="button" aria-label="Next change" title="Next change" disabled={!count} onClick={() => navigate(1)}><ChevronDown size={14}/></button>
      <button type="button" aria-label="Inline diff" title="Inline diff" aria-pressed={!sideBySide} onClick={() => setSideBySide(false)}><List size={14}/></button>
      {!isDialog && <button ref={expandButton} type="button" aria-label="Expand diff" title="Expand diff" onClick={() => setDialogOpen(true)}><Maximize2 size={14}/></button>}
      <button type="button" aria-label="Side-by-side diff" title="Side-by-side diff" aria-pressed={sideBySide} onClick={() => setSideBySide(true)}><Columns2 size={14}/></button>
    </header>
    <div className={`studio-diff-lines ${sideBySide ? "is-side-by-side" : ""}`} ref={scroll} tabIndex={0} aria-label="Diff lines">
      {groups.map(group => group.kind === "hidden"
        ? <button type="button" className="studio-diff-expand" key={`hidden-${group.index}`} onClick={() => setExpanded(old => new Set(old).add(group.index))}>Show {group.end} unchanged lines</button>
        : (() => {
          const row = rows[group.index]!;
          return <div key={row.index} className={`studio-diff-line is-${row.kind}`} data-diff-change={row.change >= 0 ? row.change : undefined}>
            {sideBySide ? <>
              <span className="studio-diff-cell"><i>{row.oldLine ?? ""}</i><code>{row.kind === "added" ? "" : row.text}</code></span>
              <span className="studio-diff-cell"><i>{row.newLine ?? ""}</i><code>{row.kind === "removed" ? "" : row.text}</code></span>
            </> : <>
              <i>{row.oldLine ?? ""}</i><i>{row.newLine ?? ""}</i><b>{row.kind === "added" ? "+" : row.kind === "removed" ? "−" : " "}</b><code>{row.text || " "}</code>
            </>}
          </div>;
        })())}
    </div>
    {dialogOpen && createPortal(<div className="studio-diff-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setDialogOpen(false); }}>
      <section ref={dialog} className="studio-diff-dialog" role="dialog" aria-modal="true" aria-label={`Review diff for ${path}`} onKeyDown={event => {
        if (event.key === "Escape") { event.stopPropagation(); setDialogOpen(false); }
        if (event.key === "Tab") {
          const items = [...event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), [tabindex='0']")];
          if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items.at(-1)?.focus(); }
          else if (!event.shiftKey && document.activeElement === items.at(-1)) { event.preventDefault(); items[0]?.focus(); }
        }
      }}>
        <PopupHeader title={path} onClose={() => setDialogOpen(false)} />
        <StudioDiffViewer before={before} after={after} path={path} isDialog />
      </section>
    </div>, document.querySelector(".cp-ide") ?? document.body)}
  </section>;
}
