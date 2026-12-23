import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";

export function ToolbarIconButton({ label, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return <button type="button" className="rn-toolbar-icon" aria-label={label} title={label} {...props}>{children}</button>;
}

export function ToolbarOverflow({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);
  useEffect(() => {
    if (open) panel.current?.querySelector<HTMLElement>("button, a[href]")?.focus();
  }, [open]);
  return <div className="rn-toolbar-overflow" ref={root} onKeyDown={event => {
    if (event.key === "Escape" && open) { event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
  }}>
    <button ref={trigger} type="button" className="rn-toolbar-icon" aria-label="More actions" title="More actions" aria-expanded={open} aria-controls={open ? "studio-more-actions" : undefined} onClick={() => setOpen(value => !value)}><MoreHorizontal size={17}/></button>
    {open && <div ref={panel} id="studio-more-actions" className="rn-toolbar-popover" onClick={event => { if ((event.target as Element).closest("button, a")) { setOpen(false); trigger.current?.focus(); } }}>{children}</div>}
  </div>;
}
