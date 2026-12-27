import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Monitor, Smartphone, Tablet } from "lucide-react";

type Props = { viewport: string; setViewport(value: string): void; viewportHeight: string; setViewportHeight(value: string): void };

export function PreviewSizeControl({ viewport, setViewport, viewportHeight, setViewportHeight }: Props) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const height = popup.current?.offsetHeight ?? 220;
      setPosition({ left: Math.max(8, Math.min(rect.right - 190, window.innerWidth - 198)),
        top: rect.bottom + height + 8 > window.innerHeight ? Math.max(8, rect.top - height - 4) : rect.bottom + 4 });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!trigger.current?.contains(event.target as Node) && !popup.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape, true);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape, true); };
  }, [open]);
  return <div className="cp-custom-viewport">
    <button ref={trigger} type="button" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>Size</button>
    {open && createPortal(<div ref={popup} id={id} role="group" aria-label="Preview size" className="cp-viewport-popover" style={position}>
      <div className="cp-segmented" role="group" aria-label="Preview viewport">
        {([["Desktop", "100%", Monitor], ["Tablet", "768px", Tablet], ["Mobile", "375px", Smartphone]] as const).map(([label, width, Icon]) =>
          <button key={label} type="button" className={`cp-icon-btn ${viewport === width ? "is-active" : ""}`} title={label} aria-label={label}
            onClick={() => { setViewport(width); setViewportHeight("100%"); }}><Icon size={14}/></button>)}
      </div>
      <label>Width (px)<input type="number" min="200" max="4096" defaultValue={viewport.endsWith("px") ? parseInt(viewport) : 1024}
        onChange={event => { const n = Number(event.target.value); if (n >= 200 && n <= 4096) setViewport(n + "px"); }}/></label>
      <label>Height (px)<input type="number" min="200" max="4096" defaultValue={viewportHeight.endsWith("px") ? parseInt(viewportHeight) : 768}
        onChange={event => { const n = Number(event.target.value); if (n >= 200 && n <= 4096) setViewportHeight(n + "px"); }}/></label>
      <button type="button" onClick={() => { setViewport("100%"); setViewportHeight("100%"); setOpen(false); trigger.current?.focus(); }}>Reset size</button>
    </div>, document.body)}
  </div>;
}
