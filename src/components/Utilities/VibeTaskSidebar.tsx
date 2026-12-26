"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import {
  createVibeTask,
  createVibeThread,
  loadVibeTaskStore,
  saveVibeTaskStore,
  threadsForTask,
  type VibeAgentThread,
  type VibeTaskStore,
} from "../../runtime/vibeTasks";

export function VibeTaskSidebar({
  projectId,
  activeThreadId,
  onSelectThread,
}: {
  projectId: string;
  activeThreadId?: string;
  onSelectThread?: (thread: VibeAgentThread) => void;
}) {
  const [store, setStore] = useState<VibeTaskStore>(() => loadVibeTaskStore(projectId));
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const updateStore = (next: VibeTaskStore) => {
    setStore(next);
    saveVibeTaskStore(projectId, next);
  };

  const addTask = () => {
    const title = `Task ${store.tasks.length + 1}`;
    const { store: next, task } = createVibeTask(store, projectId, title);
    updateStore(next);
    setExpanded(prev => ({ ...prev, [task.id]: true }));
  };

  const addThread = (taskId: string) => {
    const count = threadsForTask(store, taskId).length + 1;
    const { store: next, thread } = createVibeThread(store, taskId, `Thread ${count}`);
    updateStore(next);
    setExpanded(prev => ({ ...prev, [taskId]: true }));
    onSelectThread?.(thread);
  };

  return (
    <aside className="rn-vibe-tasks" aria-label="Tasks and threads" style={{ padding: "8px 8px 4px", borderBottom: "1px solid var(--vibe-line)", fontSize: 12 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: store.tasks.length ? 6 : 0 }}>
        <strong style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.04em", opacity: 0.7 }}>Tasks</strong>
        <button type="button" onClick={addTask} aria-label="New task" title="New task" style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 11, padding: "2px 6px" }}>
          <Plus size={12} aria-hidden="true" /> New task
        </button>
      </div>
      {store.tasks.map(task => {
        const isOpen = expanded[task.id] ?? true;
        const threads = threadsForTask(store, task.id);
        return (
          <div key={task.id} style={{ marginBottom: 4 }}>
            <button
              type="button"
              onClick={() => setExpanded(prev => ({ ...prev, [task.id]: !isOpen }))}
              aria-expanded={isOpen}
              style={{ display: "flex", width: "100%", alignItems: "center", gap: 4, background: "transparent", border: 0, color: "inherit", padding: "3px 2px", cursor: "pointer", textAlign: "left", fontWeight: 500 }}
            >
              {isOpen ? <ChevronDown size={12} aria-hidden="true" /> : <ChevronRight size={12} aria-hidden="true" />}
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{task.title}</span>
            </button>
            {isOpen && (
              <div style={{ paddingLeft: 16, display: "grid", gap: 2 }}>
                {threads.map(thread => (
                  <button
                    key={thread.id}
                    type="button"
                    aria-current={thread.id === activeThreadId ? "true" : undefined}
                    onClick={() => onSelectThread?.(thread)}
                    style={{ display: "flex", alignItems: "center", gap: 5, background: thread.id === activeThreadId ? "var(--rn-hover, rgba(167,139,250,0.12))" : "transparent", border: 0, borderRadius: 4, color: "inherit", padding: "2px 6px", cursor: "pointer", textAlign: "left", fontSize: 11 }}
                  >
                    <span aria-hidden="true">{thread.status === "completed" ? "✓" : "●"}</span>
                    <span>{thread.title}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => addThread(task.id)}
                  style={{ display: "inline-flex", alignItems: "center", gap: 3, background: "transparent", border: 0, color: "var(--vibe-muted)", padding: "2px 6px", cursor: "pointer", fontSize: 11, textAlign: "left" }}
                >
                  <Plus size={11} aria-hidden="true" /> New thread
                </button>
              </div>
            )}
          </div>
        );
      })}
    </aside>
  );
}
