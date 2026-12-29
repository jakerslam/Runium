"use client";

import React, { useState } from "react";
import { ArrowRight, Plus, Sparkles } from "lucide-react";
import type { VibeThread } from "./codeStudioVibePresentation";
import type { VibeTask } from "./vibeTasks";
import { groupVibeSessions, type SessionGroup } from "./groupVibeSessions";
import "./vibeSessionOverview.css";

export function VibeSessionOverview({ threads, tasks, runningId, pendingIds, onResume, onNew, onClose }: {
  threads: VibeThread[]; tasks: VibeTask[]; runningId: string | null; pendingIds: ReadonlySet<string>;
  onResume: (thread: VibeThread) => void; onNew: (draft: string) => void; onClose: () => void;
}) {
  const [draft, setDraft] = useState("");
  const groups = groupVibeSessions(threads, tasks, runningId, pendingIds);
  return <section className="rn-session-overview" aria-label="Session overview">
    <header><strong>Session overview</strong><button type="button" onClick={onClose}>Back to conversation</button></header>
    <div className="rn-session-overview-body">
      <div className="rn-session-overview-welcome"><Sparkles size={20} aria-hidden="true"/><h2>What will you build next?</h2></div>
      <form onSubmit={event => { event.preventDefault(); onNew(draft.trim()); }}>
        <textarea aria-label="New session draft" placeholder="Ask about your code or describe a change…" value={draft} onChange={event => setDraft(event.target.value)}/>
        <button type="submit"><Plus size={15} aria-hidden="true"/> New conversation <ArrowRight size={15} aria-hidden="true"/></button>
      </form>
      <h3>Development sessions</h3>
      <p>Groups reflect recorded task and conversation state.</p>
      {(Object.keys(groups) as SessionGroup[]).map(group => groups[group].length > 0 && <section key={group}>
        <h4>{group}</h4>
        {groups[group].map(thread => <button className="rn-session-overview-row" key={thread.id} type="button" onClick={() => onResume(thread)}>
          <span>{thread.title}<small>{tasks.find(task => task.id === thread.taskId)?.title ?? "Conversation"}</small></span><ArrowRight size={16} aria-hidden="true"/>
        </button>)}
      </section>)}
      {!Object.values(groups).some(items => items.length) && <p>No saved conversations yet.</p>}
    </div>
  </section>;
}
