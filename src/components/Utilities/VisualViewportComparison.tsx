import { useEffect, useRef, useState } from "react";

const viewports = { Desktop: [1280, 800], Tablet: [768, 1024], Mobile: [390, 844] } as const;
export type ComparisonViewport = keyof typeof viewports;

function ViewportCard({ name, srcDoc, onEdit }: { name: ComparisonViewport; srcDoc: string; onEdit: () => void }) {
  const [width, height] = viewports[name];
  const container = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const el = container.current;
    if (!el) return;
    const update = () => setScale(Math.min(1, el.clientWidth / width));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [width]);
  return <article className="vd-compare-card">
    <header><strong>{name}</strong><span>{width} × {height}</span><button type="button" onClick={onEdit}>Edit {name}</button></header>
    <div className="vd-compare-window" ref={container} style={{ height: height * scale }}>
      <iframe title={name + " comparison preview"} sandbox="allow-scripts" srcDoc={srcDoc} tabIndex={-1} aria-hidden="true"
        style={{ width, height, transform: "scale(" + scale + ")" }} />
    </div>
  </article>;
}

/** Each preview uses the same compiled source. Only the main canvas accepts edits. */
export function VisualViewportComparison({ srcDoc, onEdit }: { srcDoc: string; onEdit: (name: ComparisonViewport) => void }) {
  return <div className="vd-compare-grid" aria-label="Responsive viewport comparison">
    {(Object.keys(viewports) as ComparisonViewport[]).map(name =>
      <ViewportCard key={name} name={name} srcDoc={srcDoc} onEdit={() => onEdit(name)} />)}
  </div>;
}
