import { useState } from "react";
import type { VisualStyleRule } from "../../runtime/visualDev/operations";
import { responsiveProperties, type ResponsiveChange } from "../../runtime/visualDev/responsive";

export function VisualResponsiveEditor({ rules, busy, onPreview }: {
  rules: VisualStyleRule[]; busy: boolean; onPreview: (change: ResponsiveChange) => void;
}) {
  const selectors = [...new Map(rules.map(r => [r.fileId + ":" + r.selector, r])).values()];
  const [index, setIndex] = useState(0);
  const [boundary, setBoundary] = useState<ResponsiveChange["boundary"]>("max-width");
  const [pixels, setPixels] = useState("768");
  const [property, setProperty] = useState("width");
  const [value, setValue] = useState("100%");
  const [shared, setShared] = useState(false);
  const selected = selectors[index];
  if (!selected) return null;
  return <details className="vd-advanced">
    <summary>Responsive overrides</summary>
    <p>Write a breakpoint rule in a linked stylesheet. The preview applies to the selected element at any viewport. Saving affects all matches.</p>
    <label>Shared selector<select value={index} disabled={busy} onChange={e => { setIndex(Number(e.target.value)); setShared(false); }}>
      {selectors.map((r, i) => <option key={r.fileId + ":" + r.selector} value={i}>{r.path} · {r.selector}</option>)}
    </select></label>
    <label>Breakpoint<select value={boundary} disabled={busy} onChange={e => { setBoundary(e.target.value as typeof boundary); setShared(false); }}>
      <option value="max-width">At or below</option><option value="min-width">At or above</option>
    </select></label>
    <label>Viewport width (px)<input type="number" min="240" max="3840" step="1" value={pixels} disabled={busy} onChange={e => { setPixels(e.target.value); setShared(false); }} /></label>
    <label>Property<select value={property} disabled={busy} onChange={e => { setProperty(e.target.value); setShared(false); }}>
      {responsiveProperties.map(p => <option key={p}>{p}</option>)}
    </select></label>
    <label>CSS value<input value={value} disabled={busy} maxLength={150} onChange={e => { setValue(e.target.value); setShared(false); }} /></label>
    <label className="vd-checkbox"><input type="checkbox" checked={shared} disabled={busy} onChange={e => setShared(e.target.checked)} /> Apply to all matching elements</label>
    <button type="button" disabled={busy || !shared || !value.trim() || !Number.isInteger(Number(pixels)) || Number(pixels) < 240 || Number(pixels) > 3840}
      onClick={() => onPreview({ fileId: selected.fileId, selector: selected.selector, boundary, pixels: Number(pixels), property, value: value.trim(), acknowledgeShared: shared })}>Preview breakpoint edit</button>
  </details>;
}
