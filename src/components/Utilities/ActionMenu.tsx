import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import "./actionMenu.css";

export type ActionMenuItem = { id: string; label: string; destructive?: boolean; group?: string };
export function ActionMenu({ label, icon, items, onAction }: {
  label: string; icon: ReactNode; items: ActionMenuItem[]; onAction(id: string): void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0, maxHeight: 0 });
  const close = (restore: boolean) => { setOpen(false); if (restore) trigger.current?.focus(); };

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const anchor = trigger.current?.getBoundingClientRect();
      const menu = popup.current;
      if (!anchor || !menu) return;
      const width = Math.min(216, window.innerWidth - 16);
      const height = Math.min(menu.scrollHeight, window.innerHeight - 16, 420);
      const below = window.innerHeight - anchor.bottom - 8;
      const above = anchor.top - 8;
      const up = below < height && above > below;
      const available = Math.max(48, up ? above : below);
      setPosition({
        left: Math.max(8, Math.min(anchor.right - width, window.innerWidth - width - 8)),
        top: Math.max(8, up ? anchor.top - Math.min(height, available) - 4 : anchor.bottom + 4),
        maxHeight: Math.min(420, available - 4),
      });
    };
    place();
    popup.current?.querySelector<HTMLButtonElement>("button")?.focus();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      const node = event.target as Node;
      if (!trigger.current?.contains(node) && !popup.current?.contains(node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  return <>
    <button ref={trigger} type="button" className="action-menu-trigger" aria-label={label} aria-haspopup="true"
      aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(value => !value)}>{icon}</button>
    {open && createPortal(<div ref={popup} id={id} role="group" aria-label={label} className="runium-action-menu"
      style={{ position: "fixed", ...position, width: "min(216px, calc(100vw - 16px))" }}
      onKeyDown={event => {
        if (event.key === "Escape") { event.preventDefault(); close(true); return; }
        if (event.key === "Tab") { close(true); return; }
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const buttons = Array.from(popup.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 :
          (index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
        buttons[next]?.focus();
      }}>
      {items.map((item, index) => <div key={item.id}>
        {item.group && item.group !== items[index - 1]?.group && <div className="action-menu-heading" aria-hidden="true">{item.group}</div>}
        <button type="button" className={item.destructive ? "is-destructive" : undefined}
          onClick={() => { close(true); onAction(item.id); }}>{item.label}</button>
      </div>)}
    </div>, document.body)}
  </>;
}
