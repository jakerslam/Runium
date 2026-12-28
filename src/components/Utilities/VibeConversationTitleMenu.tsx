import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Archive, ArchiveRestore, ArrowLeft, ArrowUpRight, ChevronDown, ChevronRight, Copy, Eye, EyeOff, FolderInput, GitFork, Pencil, Pin, Share2 } from "lucide-react";

export type ConversationFlags = { pinned?: boolean; unread?: boolean; archived?: boolean };
export type ConversationFlagMap = Record<string, ConversationFlags>;

export function readConversationFlags(projectId: string): ConversationFlagMap {
  try {
    const value: unknown = JSON.parse(localStorage.getItem("runium:vibe:conversation-flags:" + projectId) ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, flags]) => flags && typeof flags === "object").map(([id, flags]) =>
      [id, { pinned: flags.pinned === true, unread: flags.unread === true, archived: flags.archived === true }]));
  } catch { return {}; }
}

export function saveConversationFlags(projectId: string, flags: ConversationFlagMap) {
  try { localStorage.setItem("runium:vibe:conversation-flags:" + projectId, JSON.stringify(flags)); } catch { /* Storage may be unavailable. */ }
}

type Surface = "preview" | "source" | "changes" | "terminal" | "progress";
type Action = "pin" | "rename" | "share" | "unread" | "archive" | "fork" | "copy-title" | "copy-conversation" | "copy-id";
export function VibeConversationTitleMenu({ title, flags, busy, tasks, onAction, onMove, onOpen }: {
  title: string; flags: ConversationFlags; busy: boolean; tasks: { id: string; title: string }[];
  onAction(action: Action): void; onMove(taskId?: string): void; onOpen(surface: Surface): void;
}) {
  const [open, setOpen] = useState(false);
  const [sub, setSub] = useState<"copy" | "move" | "open" | null>(null);
  const [position, setPosition] = useState({ top: 0, left: 0, maxHeight: 400 });
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const close = (focus = true) => { setOpen(false); setSub(null); if (focus) trigger.current?.focus(); };
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const top = Math.min(rect.bottom + 5, window.innerHeight - 80);
      setPosition({ top, left: Math.max(8, Math.min(rect.left, window.innerWidth - 248)), maxHeight: Math.max(64, window.innerHeight - top - 8) });
    };
    const outside = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) { setOpen(false); setSub(null); }
    };
    place();
    window.addEventListener("resize", place);
    document.addEventListener("pointerdown", outside);
    return () => { window.removeEventListener("resize", place); document.removeEventListener("pointerdown", outside); };
  }, [open]);
  useEffect(() => { if (open) menu.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus(); }, [open, sub]);
  const act = (action: Action) => { close(); onAction(action); };
  const keyDown = (event: React.KeyboardEvent) => {
    const buttons = [...(menu.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "Escape") { event.preventDefault(); if (sub) setSub(null); else close(); }
    else if (event.key === "Tab") close(false);
    else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      buttons[event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
    } else if (!sub && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const shortcuts: Record<string, Action> = { p: "pin", r: "rename", u: "unread", a: "archive" };
      const action = shortcuts[event.key.toLowerCase()];
      if (action && !(busy && action === "archive")) { event.preventDefault(); act(action); }
    }
  };
  return <>
    <button ref={trigger} type="button" className="rn-vibe-title-trigger" aria-haspopup="menu" aria-expanded={open}
      onClick={() => open ? close() : setOpen(true)}><span>{title}</span><ChevronDown size={15} aria-hidden="true"/></button>
    {open && createPortal(<div ref={menu} className="rn-vibe-title-menu" role="menu" aria-label="Conversation actions" style={{ top: position.top, left: position.left, maxHeight: position.maxHeight }} onKeyDown={keyDown}>
      {sub ? <>
        <button type="button" role="menuitem" onClick={() => setSub(null)}><ArrowLeft size={16}/><span>{sub === "copy" ? "Copy" : sub === "move" ? "Move to task" : "Open in"}</span></button>
        <hr/>
        {sub === "copy" ? <>
          <button type="button" role="menuitem" onClick={() => act("copy-title")}><Copy size={16}/>Copy title</button>
          <button type="button" role="menuitem" onClick={() => act("copy-conversation")}><Copy size={16}/>Copy conversation</button>
          <button type="button" role="menuitem" onClick={() => act("copy-id")}><Copy size={16}/>Copy conversation ID</button>
        </> : sub === "move" ? <>
          <button type="button" role="menuitem" onClick={() => { close(); onMove(); }}>Standalone conversations</button>
          {tasks.map(task => <button key={task.id} type="button" role="menuitem" onClick={() => { close(); onMove(task.id); }}><FolderInput size={16}/><span>{task.title}</span></button>)}
        </> : <>
          {(["preview", "source", "changes", "terminal", "progress"] as const).map(surface =>
            <button key={surface} type="button" role="menuitem" onClick={() => { close(); onOpen(surface); }}><ArrowUpRight size={16}/><span>{surface[0].toUpperCase() + surface.slice(1)}</span></button>)}
        </>}
      </> : <>
        <button type="button" role="menuitem" onClick={() => act("pin")}><Pin size={17}/><span>{flags.pinned ? "Unpin" : "Pin"}</span><kbd>P</kbd></button>
        <button type="button" role="menuitem" onClick={() => act("rename")}><Pencil size={17}/><span>Rename</span><kbd>R</kbd></button>
        <button type="button" role="menuitem" onClick={() => act("share")}><Share2 size={17}/><span>Share</span></button>
        <button type="button" role="menuitem" aria-haspopup="menu" onClick={() => setSub("copy")}><Copy size={17}/><span>Copy</span><ChevronRight size={15}/></button>
        <hr/>
        <button type="button" role="menuitem" onClick={() => act("unread")}>{flags.unread ? <Eye size={17}/> : <EyeOff size={17}/>}<span>{flags.unread ? "Mark as read" : "Mark as unread"}</span><kbd>U</kbd></button>
        <button type="button" role="menuitem" aria-haspopup="menu" disabled={busy} onClick={() => setSub("move")}><FolderInput size={17}/><span>Move to task</span><ChevronRight size={15}/></button>
        <hr/>
        <button type="button" role="menuitem" disabled={busy} onClick={() => act("fork")}><GitFork size={17}/><span>Fork</span></button>
        <hr/>
        <button type="button" role="menuitem" aria-haspopup="menu" onClick={() => setSub("open")}><ArrowUpRight size={17}/><span>Open in</span><ChevronRight size={15}/></button>
        <hr/>
        <button type="button" role="menuitem" disabled={busy} onClick={() => act("archive")}>{flags.archived ? <ArchiveRestore size={17}/> : <Archive size={17}/>}<span>{flags.archived ? "Restore" : "Archive"}</span><kbd>A</kbd></button>
      </>}
    </div>, document.body)}
  </>;
}
