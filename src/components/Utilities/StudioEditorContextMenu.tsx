import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

export type StudioEditorMenuAction = { label: string; shortcut?: string; disabled?: boolean; run: () => void };

export function StudioEditorContextMenu({ x, y, actions, onClose }: {
  x: number; y: number; actions: StudioEditorMenuAction[]; onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
    const dismiss = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) onClose(); };
    window.addEventListener("pointerdown", dismiss);
    return () => window.removeEventListener("pointerdown", dismiss);
  }, [onClose]);
  return createPortal(<div ref={ref} className="cp-editor-tab-menu cp-editor-context-menu" role="menu" aria-label="Editor actions"
    style={{ left: Math.max(0, Math.min(x, window.innerWidth - 225)), top: Math.max(0, Math.min(y, window.innerHeight - actions.length * 30 - 16)) }}
    onKeyDown={event => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const buttons = [...(ref.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
        buttons[(buttons.indexOf(document.activeElement as HTMLButtonElement) + (event.key === "ArrowDown" ? 1 : buttons.length - 1)) % buttons.length]?.focus();
      }
    }}>
    {actions.map(action => <button key={action.label} role="menuitem" disabled={action.disabled} onClick={() => { onClose(); action.run(); }}>
      <span>{action.label}</span><small>{action.shortcut}</small>
    </button>)}
  </div>, document.body);
}
