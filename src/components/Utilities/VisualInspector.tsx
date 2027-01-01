import { useRef, useState } from "react";
import { AlignHorizontalDistributeCenter, Box, Code2, Columns2, Grid2X2, MoreHorizontal, Rows2, Square } from "lucide-react";
import { visualComputedKey } from "../../runtime/visualDev/properties";
import { visualLayoutModes, type VisualLayoutChange } from "../../runtime/visualDev/layout";
import type { VisualObservation } from "../../runtime/visualDev/bridge";
import type { VisualRef } from "../../runtime/visualDev/html";

type Props = {
  element: VisualRef;
  observation: VisualObservation;
  busy: boolean;
  count?: number;
  commonValues?: Record<string, string>;
  onPreview: (property: string, value: string) => void;
  onLayoutPreview: (changes: VisualLayoutChange[]) => void;
  text?: string;
  onTextPreview: (value: string) => void;
  onSvgPreview?: (name: string, value: string) => void;
  onSource: () => void;
  onAction: (action: "duplicate" | "delete" | "up" | "down") => void;
};

function hexColor(value: string) {
  const rgb = /^rgba?\(\s*(\d+)[, ]+\s*(\d+)[, ]+\s*(\d+)/.exec(value);
  return rgb ? "#" + rgb.slice(1, 4).map(n => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("") : "#000000";
}

function ColorPicker({ label, value, disabled, onChange }: { label: string; value: string; disabled: boolean; onChange: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  return <input type="color" aria-label={label + " picker"} disabled={disabled} value={draft}
    onChange={e => setDraft(e.target.value)} onBlur={() => { if (draft !== value) onChange(draft); }} />;
}

function DesignField({ label, value, disabled, onChange }: { label: string; value: string; disabled: boolean; onChange: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  const drag = useRef<{ x: number; n: number; unit: string; last: string } | null>(null);
  const cancelled = useRef(false);
  const numeric = (s: string) => /^(-?(?:\d+\.?\d*|\.\d+))([a-z%]*)$/i.exec(s.trim());
  const finish = (next: string) => { if (next.trim() && next !== value) onChange(next.trim()); };
  return <label className="vd-field"><span
    onPointerDown={e => {
      const n = numeric(draft); if (!n || disabled || e.button !== 0) return;
      e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { x: e.clientX, n: Number(n[1]), unit: n[2] ?? "", last: draft };
    }}
    onPointerMove={e => {
      const d = drag.current; if (!d) return;
      const n = d.n + (e.clientX - d.x) * (e.shiftKey ? 10 : e.altKey ? 0.1 : 1);
      d.last = String(Math.round(n * 100) / 100) + d.unit; setDraft(d.last);
    }}
    onPointerUp={() => { const d = drag.current; drag.current = null; if (d) finish(d.last); }}
    onPointerCancel={() => { drag.current = null; setDraft(value); }}
    className="vd-field-label">{label}</span>
    <input aria-label={label} value={draft} disabled={disabled} onChange={e => { cancelled.current = false; setDraft(e.target.value); }}
      onBlur={() => { if (!cancelled.current) finish(draft); cancelled.current = false; }} onKeyDown={e => {
        if (e.key === "Escape") { e.preventDefault(); cancelled.current = true; setDraft(value); e.currentTarget.value = value; e.currentTarget.blur(); }
        else if (e.key === "Enter") e.currentTarget.blur();
        else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          const n = numeric(draft); if (!n) return;
          e.preventDefault(); const step = e.shiftKey ? 10 : e.altKey ? 0.1 : 1;
          setDraft(String(Math.round((Number(n[1]) + (e.key === "ArrowUp" ? step : -step)) * 100) / 100) + (n[2] ?? ""));
        }
      }} />
  </label>;
}

export function VisualInspector({ element, observation, busy, count = 1, commonValues, onPreview, onLayoutPreview, text, onSvgPreview, onTextPreview, onSource, onAction }: Props) {
  const [menu, setMenu] = useState(false);
  const values = observation.computed;
  const computed = (property: string) => commonValues ? commonValues[visualComputedKey(property)] ?? "Mixed" : values[visualComputedKey(property)] ?? "";
  const field = (label: string, property: string, displayValue?: string) => {
    const raw = displayValue ?? computed(property);
    const current = raw.replace(/^(-?\d+\.\d{2,})(px|%)$/, (_, n: string, unit: string) => String(Math.round(Number(n) * 10) / 10) + unit);
    return <DesignField key={property + current} label={label} value={current} disabled={busy} onChange={value => onPreview(property, value)} />;
  };
  const select = (label: string, property: string, options: string[]) => <label className="vd-field" key={property}><span>{label}</span>
    <select aria-label={label} disabled={busy} value={computed(property)} onChange={e => onPreview(property, e.target.value)}>
      {!options.includes(computed(property)) && <option value={computed(property)}>{computed(property)}</option>}
      {options.map(option => <option key={option}>{option}</option>)}
    </select>
  </label>;
  const color = (label: string, property: string) => <div className="vd-color-field">
    <ColorPicker key={computed(property)} label={label} value={hexColor(computed(property))} disabled={busy} onChange={value => onPreview(property, value)} />
    {field(label, property, computed(property) === "rgba(0, 0, 0, 0)" ? "transparent" : /^rgb\(/.test(computed(property)) ? hexColor(computed(property)).toUpperCase() : computed(property))}
  </div>;
  const textElement = !!element.text || /^(h[1-6]|p|span|a|button|label|li|strong|em)$/.test(element.tag);
  const name = /^h[1-6]$/.test(element.tag) ? "Heading" : element.tag === "img" ? "Image" : textElement ? "Text" : "Container";
  return <>
    <div className="vd-inspector-identity">
      <div className="vd-inspector-title"><Box size={16} /><strong>{count > 1 ? count + " elements" : name}</strong>
        <button type="button" aria-label="View source" title="View source" onClick={onSource}><Code2 size={16} /></button>
        <div className="vd-action-menu">
          <button type="button" aria-label="Element actions" aria-expanded={menu} onClick={() => setMenu(!menu)}><MoreHorizontal size={16} /></button>
          {menu && <div className="vd-action-popover">
            {([["Duplicate text element", "duplicate"], ["Move up", "up"], ["Move down", "down"], ["Delete element", "delete"]] as const).map(([label, action]) =>
              <button type="button" key={action} disabled={busy} onClick={() => { setMenu(false); onAction(action); }}>{label}</button>)}
          </div>}
        </div>
      </div>
      <p>{count > 1 ? "Common properties · mixed values shown" : element.tag + " · " + element.path}</p>
    </div>
    {element.syntax === "svg" && onSvgPreview && <section className="vd-inspector-section">
      <h3>Vector geometry</h3>
      {Object.entries({
        svg: ["width", "height", "viewBox"], g: ["transform"],
        rect: ["x", "y", "width", "height", "rx", "ry", "fill", "stroke", "stroke-width", "opacity", "transform"],
        circle: ["cx", "cy", "r", "fill", "stroke", "stroke-width", "opacity", "transform"],
        ellipse: ["cx", "cy", "rx", "ry", "fill", "stroke", "stroke-width", "opacity", "transform"],
        line: ["x1", "y1", "x2", "y2", "stroke", "stroke-width", "opacity", "transform"],
        polygon: ["points", "fill", "stroke", "stroke-width", "opacity", "transform"],
        polyline: ["points", "fill", "stroke", "stroke-width", "opacity", "transform"],
        path: ["d", "fill", "stroke", "stroke-width", "opacity", "transform"],
        text: ["x", "y", "fill", "stroke", "stroke-width", "opacity", "transform", "font-size"],
      } as Record<string, string[]>).find(([tag]) => tag === element.tag)?.[1]?.map(name =>
        <DesignField key={name + (element.attributeValues[name] ?? "")} label={name} value={element.attributeValues[name] ?? ""}
          disabled={busy} onChange={value => onSvgPreview(name, value)} />)}
    </section>}
    <section className="vd-inspector-section">
      <h3>Layout</h3>
      <div className="vd-layout-options" role="group" aria-label="Display layout">
        {([[ "Block", "block", Square ], ["Row", "row", Columns2], ["Column", "column", Rows2], ["Grid", "grid", Grid2X2]] as const).map(([label, mode, Icon]) => {
          const direction = computed("flex-direction");
          const active = mode === "block" ? computed("display") === "block"
            : mode === "grid" ? computed("display") === "grid"
            : computed("display") === "flex" && (mode === "column" ? direction.startsWith("column") : direction.startsWith("row"));
          return <button key={mode} type="button" title={label} aria-label={label + " layout"} aria-pressed={active} disabled={busy}
            onClick={() => onLayoutPreview(visualLayoutModes[mode])}><Icon size={16} /></button>;
        })}
      </div>
      <div className="vd-field-grid">{field("W", "width")}{field("H", "height")}</div>
      <div className="vd-field-grid">
        {(["width", "height"] as const).map(dimension => <label className="vd-field" key={dimension}>
          <span>{dimension === "width" ? "Width sizing" : "Height sizing"}</span>
          <select aria-label={dimension + " sizing preset"} disabled={busy} value="" onChange={e => onPreview(dimension, e.target.value)}>
            <option value="" disabled>Choose</option>
            <option value="auto">Auto</option><option value="fit-content">Fit contents</option>
            <option value="100%">100% of parent</option><option value="min-content">Min content</option><option value="max-content">Max content</option>
          </select>
        </label>)}
      </div>
      {(computed("display") === "flex" || computed("display") === "grid") && <>
        <div className="vd-field-grid">{field("Row gap", "row-gap")}{field("Column gap", "column-gap")}</div>
      </>}
      {computed("display") === "flex" && <div className="vd-field-grid">{select("Align", "align-items", ["normal", "start", "center", "end", "stretch", "baseline"])}
        {select("Justify", "justify-content", ["normal", "start", "center", "end", "space-between", "space-around", "space-evenly"])}</div>}
      {computed("display") === "flex" && <><div className="vd-field-grid">{select("Wrap", "flex-wrap", ["nowrap", "wrap", "wrap-reverse"])}
        {select("Direction", "flex-direction", ["row", "row-reverse", "column", "column-reverse"])}</div>
        {computed("flex-wrap") !== "nowrap" && select("Line alignment", "align-content", ["normal", "start", "center", "end", "stretch", "space-between", "space-around", "space-evenly"])}</>}
      {computed("display") === "grid" && <><label className="vd-field"><span>Column tracks</span>
        <select aria-label="Grid column preset" disabled={busy} value="" onChange={e => onPreview("grid-template-columns", e.target.value)}>
          <option value="" disabled>Choose</option>
          {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={`repeat(${n}, minmax(0, 1fr))`}>{n} equal {n === 1 ? "column" : "columns"}</option>)}
          <option value="repeat(auto-fit, minmax(min(100%, 240px), 1fr))">Responsive columns (240px minimum)</option>
        </select></label>
        {field("Columns", "grid-template-columns")}{field("Rows", "grid-template-rows")}
        {select("Align items", "align-items", ["normal", "start", "center", "end", "stretch", "baseline"])}
        {select("Justify items", "justify-items", ["normal", "start", "center", "end", "stretch"])}</>}
      <div className="vd-field-grid">{field("Padding", "padding")}{field("Margin", "margin")}</div>
      <details><summary>Individual spacing</summary>
        <div className="vd-field-grid">{field("Padding top", "padding-top")}{field("Padding right", "padding-right")}
          {field("Padding bottom", "padding-bottom")}{field("Padding left", "padding-left")}</div>
        <div className="vd-field-grid">{field("Margin top", "margin-top")}{field("Margin right", "margin-right")}
          {field("Margin bottom", "margin-bottom")}{field("Margin left", "margin-left")}</div>
      </details>
      <details><summary>Item sizing and placement</summary>
        <div className="vd-field-grid">{field("Grow", "flex-grow")}{field("Shrink", "flex-shrink")}
          {field("Basis", "flex-basis")}{field("Order", "order")}</div>
        {select("Align self", "align-self", ["auto", "normal", "start", "center", "end", "stretch", "baseline"])}
        {select("Justify self", "justify-self", ["auto", "normal", "start", "center", "end", "stretch"])}
        {field("Grid column", "grid-column")}{field("Grid row", "grid-row")}
      </details>
      <details><summary>Size constraints</summary><div className="vd-field-grid">{field("Min W", "min-width")}{field("Max W", "max-width")}{field("Min H", "min-height")}{field("Max H", "max-height")}</div></details>
    </section>
    {textElement && <section className="vd-inspector-section">
      <h3>Typography</h3>
      {select("Font family", "font-family", ["system-ui", "Arial, sans-serif", "Georgia, serif", "monospace", "Verdana, sans-serif"])}
      <div className="vd-field-grid">{field("Font size", "font-size")}
        {select("Weight", "font-weight", ["normal", "400", "500", "600", "700", "800", "900"])}
      </div>
      <div className="vd-field-grid">{field("Line height", "line-height")}{field("Tracking", "letter-spacing")}</div>
      {select("Decoration", "text-decoration-line", ["none", "underline", "line-through", "overline"])}
      {select("Wrapping", "white-space", ["normal", "nowrap", "pre", "pre-wrap", "pre-line"])}
      {select("Text alignment", "text-align", ["start", "left", "center", "right", "justify"])}
      {color("Text color", "color")}
    </section>}
    {text !== undefined && <section className="vd-inspector-section">
      <h3>Content</h3>
      <label className="vd-field"><span>Text</span><input key={text} aria-label="Element text" defaultValue={text} disabled={busy}
        onBlur={e => { if (e.currentTarget.value !== text) onTextPreview(e.currentTarget.value); }}
        onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} /></label>
    </section>}
    <section className="vd-inspector-section">
      <h3>Appearance</h3>
      {color("Fill", "background-color")}
      <div className="vd-field-grid">{field("Radius", "border-radius")}</div>
    </section>
    <details className="vd-inspector-section"><summary>Border</summary>
      <div className="vd-field-grid">{field("Border width", "border-width")}{select("Border style", "border-style", ["none", "solid", "dashed", "dotted", "double"])}</div>
      {color("Border color", "border-color")}
    </details>
    <details className="vd-inspector-section"><summary>Effects</summary>{field("Opacity", "opacity")}
      {field("Rotation", "rotate")}{field("Scale", "scale")}{field("Origin", "transform-origin")}
      {field("Shadow", "box-shadow")}</details>
    <p className="vd-inspector-note"><AlignHorizontalDistributeCenter size={14} /> Changes preview as inline styles. Apply to save to source.</p>
  </>;
}
