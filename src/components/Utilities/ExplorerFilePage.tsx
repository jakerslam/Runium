import { useEffect, useState, type ReactNode } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";

type File = SandboxProject["files"][number];
const PAGE_SIZE = 150;

/** Keep large folders responsive while retaining access to every file. */
export function ExplorerFilePage({ files, activeId, render }: {
  files: File[];
  activeId: string;
  render: (file: File) => ReactNode;
}) {
  const [page, setPage] = useState(0);
  const lastPage = Math.max(0, Math.ceil(files.length / PAGE_SIZE) - 1);
  const current = Math.min(page, lastPage);
  useEffect(() => {
    const index = files.findIndex(file => file.id === activeId);
    if (index >= 0) setPage(Math.floor(index / PAGE_SIZE));
    // Page selection follows navigation, while manual paging survives edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);
  return <>
    {files.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE).map(render)}
    {lastPage > 0 && <div className="cp-explorer-pagination">
      <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous files</button>
      <span>{current + 1} / {lastPage + 1}</span>
      <button type="button" disabled={current === lastPage} onClick={() => setPage(current + 1)}>Next files</button>
    </div>}
  </>;
}

export function indexExplorerFiles(files: File[]) {
  const byParent = new Map<string, File[]>();
  const basenameCounts = new Map<string, number>();
  for (const file of files) {
    const slash = file.name.lastIndexOf("/");
    const parent = slash < 0 ? "" : file.name.slice(0, slash);
    const leaf = file.name.slice(slash + 1);
    const siblings = byParent.get(parent) ?? [];
    siblings.push(file);
    byParent.set(parent, siblings);
    basenameCounts.set(leaf, (basenameCounts.get(leaf) ?? 0) + 1);
  }
  return { byParent, basenameCounts };
}
