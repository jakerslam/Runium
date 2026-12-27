import React, { useMemo, useState } from "react";
import { Check, CircleAlert, ChevronDown, ChevronRight, MoreHorizontal, Pencil, Plus, X } from "lucide-react";
import type { VibeThread } from "./codeStudioVibePresentation";
import type { VibeTask } from "./vibeTasks";
import { matchesVibeConversation } from "./vibeConversationContinuity";

export function VibeTaskNavigation({ tasks, threads, activeId, search, busy, runningId, onSelect, onNewThread, onRenameThread, onDeleteThread, onEdit, onArchive, onDelete }: {
  tasks: VibeTask[];
  threads: VibeThread[];
  activeId: string;
  search: string;
  busy: boolean;
  runningId?: string | null;
  onSelect: (thread: VibeThread) => void;
  onNewThread: (task: VibeTask) => void;
  onRenameThread: (thread: VibeThread) => void;
  onDeleteThread: (thread: VibeThread) => void;
  onEdit: (task: VibeTask) => void;
  onArchive: (task: VibeTask) => void;
  onDelete: (task: VibeTask) => void;
}) {
  const [closed, setClosed] = useState<Set<string>>(() => new Set());
  const [menu, setMenu] = useState<string | null>(null);
  const query = search.trim().toLowerCase();
  const threadsByTask = useMemo(() => {
    const grouped = new Map<string, VibeThread[]>();
    for (const thread of threads) if (thread.taskId) {
      const members = grouped.get(thread.taskId) ?? [];
      members.push(thread);
      grouped.set(thread.taskId, members);
    }
    return grouped;
  }, [threads]);
  return <div className="rn-vibe-task-groups">
    {tasks.map(task => {
      const members = threadsByTask.get(task.id) ?? [];
      const matches = !query || task.title.toLowerCase().includes(query) || members.some(thread => matchesVibeConversation(thread, query));
      if (!matches) return null;
      const expanded = !closed.has(task.id) || !!query;
      return <section key={task.id} className="rn-vibe-task-group" aria-label={task.title}>
        <div className="rn-vibe-task-heading">
          <button type="button" className="rn-vibe-task-toggle" aria-expanded={expanded} onClick={() => setClosed(previous => {
            const next = new Set(previous);
            if (next.has(task.id)) next.delete(task.id); else next.add(task.id);
            return next;
          })}>{expanded ? <ChevronDown size={14}/> : <ChevronRight size={14}/>}<span>{task.title}{task.archived ? " · Archived" : ""}</span></button>
          <button type="button" className="rn-vibe-sidebar-icon" aria-label={"Options for " + task.title} aria-expanded={menu === task.id} onClick={() => setMenu(menu === task.id ? null : task.id)}><MoreHorizontal size={15}/></button>
        </div>
        {menu === task.id && <div className="rn-vibe-task-menu">
          <button type="button" onClick={() => { setMenu(null); onEdit(task); }}>Edit task</button>
          <button type="button" onClick={() => { setMenu(null); onArchive(task); }}>{task.archived ? "Unarchive task" : "Archive task"}</button>
          <button type="button" onClick={() => { setMenu(null); onDelete(task); }}>Delete task</button>
        </div>}
        {expanded && <div className="rn-vibe-task-threads">
          {members.filter(thread => !query || task.title.toLowerCase().includes(query) || matchesVibeConversation(thread, query)).map(thread =>
            <div className={"rn-vibe-sidebar-row" + (thread.id === activeId ? " is-selected" : "")} key={thread.id}>
              <button type="button" className="rn-vibe-sidebar-open" title={thread.collaboration?.sessions.at(-1)?.state ? "Last response " + thread.collaboration.sessions.at(-1)?.state : undefined} aria-current={thread.id === activeId ? "true" : undefined} onClick={() => onSelect(thread)}><strong>{thread.title}</strong>{thread.id === runningId ? <small role="status">Generating</small> :
                thread.collaboration?.sessions.at(-1)?.state === "completed" ? <Check size={12} aria-hidden="true"/> :
                thread.collaboration?.sessions.at(-1)?.state === "failed" ? <CircleAlert size={12} aria-hidden="true"/> : null}</button>
              <button type="button" className="rn-vibe-sidebar-icon" aria-label={"Rename " + thread.title} onClick={() => onRenameThread(thread)}><Pencil size={12}/></button>
              <button type="button" className="rn-vibe-sidebar-icon" aria-label={"Delete " + thread.title} disabled={busy} onClick={() => onDeleteThread(thread)}><X size={13}/></button>
            </div>)}
          {!task.archived && <button type="button" className="rn-vibe-task-add" onClick={() => onNewThread(task)}><Plus size={13}/> New thread</button>}
        </div>}
      </section>;
    })}
  </div>;
}
