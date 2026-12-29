import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowUpRight, ClipboardList, FileText, Folder, GitPullRequest, MessageSquare, Search, Sparkles } from "lucide-react";
import {
  searchWorkspace, WORKSPACE_SEARCH_CATEGORIES,
  type WorkspaceSearchCategory, type WorkspaceSearchEntry, type WorkspaceSearchTarget,
} from "../runtime/workspaceSearch";
import "./workspaceSearch.css";

const icons = {
  Projects: Folder,
  Sessions: MessageSquare,
  Tasks: ClipboardList,
  "Pull requests": GitPullRequest,
  Pages: FileText,
  Actions: Sparkles,
};

export interface WorkspaceSearchProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  entries: readonly WorkspaceSearchEntry[];
  onNavigate: (target: WorkspaceSearchTarget) => void;
  currentProjectId?: string;
  loading?: boolean;
  error?: string;
}

export function WorkspaceSearch({ open, onOpen, onClose, entries, onNavigate, currentProjectId, loading, error }: WorkspaceSearchProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<WorkspaceSearchCategory | "All">("All");
  const [active, setActive] = useState(0);
  const results = useMemo(() => searchWorkspace(entries, query, category, currentProjectId), [entries, query, category, currentProjectId]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || (event.target instanceof Element && event.target.closest(".cm-editor, .monaco-editor, .xterm, [data-code-editor]"))) return;
      if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k") {
        if (open || document.querySelector("dialog[open]")) return;
        event.preventDefault();
        onOpen();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [open, onOpen]);

  useEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    const previous = document.activeElement as HTMLElement | null;
    setQuery("");
    setCategory("All");
    setActive(0);
    element.showModal();
    input.current?.focus();
    return () => {
      element.close();
      if (previous?.isConnected) previous.focus();
    };
  }, [open]);

  useEffect(() => {
    if (open && results[active]) document.getElementById(id + "-result-" + active)?.scrollIntoView({ block: "nearest" });
  }, [active, id, open, results]);

  function select(entry: WorkspaceSearchEntry) {
    onClose();
    onNavigate({ category: entry.category, id: entry.id, projectId: entry.projectId });
  }

  return <dialog ref={dialog} className="workspace-search" aria-label="Search workspace"
    onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); onClose(); } }}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="workspace-search-input">
      <Search size={19} aria-hidden="true" />
      <input ref={input} type="search" role="combobox" aria-label="Search workspace"
        aria-expanded="true" aria-controls={id + "-results"} aria-autocomplete="list"
        aria-activedescendant={results[active] ? id + "-result-" + active : undefined}
        placeholder="Search projects, sessions, tasks and more…" value={query}
        onChange={event => { setQuery(event.target.value); setActive(0); }}
        onKeyDown={event => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setActive(index => results.length ? (index + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length : 0);
          } else if (event.key === "Enter" && results[active]) {
            event.preventDefault();
            select(results[active]);
          }
        }} />
      <button type="button" className="workspace-search-close" onClick={onClose} aria-label="Close search">Esc</button>
    </div>
    <div className="workspace-search-categories" role="group" aria-label="Search categories">
      {(["All", ...WORKSPACE_SEARCH_CATEGORIES] as const).map(item =>
        <button key={item} type="button" aria-pressed={category === item}
          onClick={() => { setCategory(item); setActive(0); input.current?.focus(); }}>{item}</button>)}
    </div>
    <div className="workspace-search-results" id={id + "-results"} role="listbox" aria-label="Search results">
      {results.map((entry, index) => {
        const Icon = icons[entry.category];
        return <div key={JSON.stringify([entry.category, entry.projectId, entry.id])}
          id={id + "-result-" + index} role="option" aria-selected={index === active}
          className="workspace-search-result" onMouseDown={event => event.preventDefault()}
          onMouseMove={() => setActive(index)} onClick={() => select(entry)}>
          <Icon size={17} aria-hidden="true" />
          <span><strong>{entry.title}</strong>{entry.description && <small>{entry.description}</small>}</span>
          <span className="workspace-search-kind">{entry.category}</span>
          <ArrowUpRight className="workspace-search-arrow" size={15} aria-hidden="true" />
        </div>;
      })}
    </div>
    {loading && <p className="workspace-search-empty" role="status">Loading workspace records…</p>}
    {error && <p className="workspace-search-empty" role="status">{error}</p>}
    {!loading && !results.length && <p className="workspace-search-empty" role="status">No matches. Try another search or category.</p>}
  </dialog>;
}
