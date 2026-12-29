import { useState } from "react";
import { AlignHorizontalDistributeCenter, Box, Code2, Columns2, Grid2X2, MoreHorizontal, Rows2, Square } from "lucide-react";
import { visualComputedKey } from "../../runtime/visualDev/properties";
import type { VisualObservation } from "../../runtime/visualDev/bridge";
import type { VisualRef } from "../../runtime/visualDev/html";

type Props = {
  element: VisualRef;
  observation: VisualObservation;
  busy: boolean;
  onPreview: (property: string, value: string) => void;
  text?: string;
  onTextPreview: (value: string) => void;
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

export function VisualInspector({ element, observation, busy, onPreview, text, onTextPreview, onSource, onAction }: Props) {
  const [menu, setMenu] = useState(false);
  const values = observation.computed;
  const computed = (property: string) => values[visualComputedKey(property)] ?? "";
  const field = (label: string, property: string, displayValue?: string) => {
    const current = displayValue ?? computed(property);
    return <label className="vd-field" key={property}><span>{label}</span>
      <input key={current} aria-label={label} defaultValue={current} disabled={busy}
        onBlur={e => { const next = e.currentTarget.value.trim(); if (next && next !== current) onPreview(property, next); }}
        onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} />
    </label>;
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
      <div className="vd-inspector-title"><Box size={16} /><strong>{name}</strong>
        <button type="button" aria-label="View source" title="View source" onClick={onSource}><Code2 size={16} /></button>
        <div className="vd-action-menu">
          <button type="button" aria-label="Element actions" aria-expanded={menu} onClick={() => setMenu(!menu)}><MoreHorizontal size={16} /></button>
          {menu && <div className="vd-action-popover">
            {([["Duplicate text element", "duplicate"], ["Move up", "up"], ["Move down", "down"], ["Delete element", "delete"]] as const).map(([label, action]) =>
              <button type="button" key={action} disabled={busy} onClick={() => { setMenu(false); onAction(action); }}>{label}</button>)}
          </div>}
        </div>
      </div>
      <p>{element.tag} · {element.path}</p>
    </div>
    <section className="vd-inspector-section">
      <h3>Layout</h3>
      <div className="vd-layout-options" role="group" aria-label="Display layout">
        {([[ "Block", "block", Square ], ["Row", "flex", Columns2], ["Column", "column", Rows2], ["Grid", "grid", Grid2X2]] as const).map(([label, value, Icon]) => {
          const active = value === "column" ? computed("display") === "flex" && computed("flex-direction") === "column"
            : computed("display") === value && (value !== "flex" || computed("flex-direction") !== "column");
          return <button key={label} type="button" title={label} aria-label={label + " layout"} aria-pressed={active} disabled={busy || (value === "column" && computed("display") !== "flex")}
            onClick={() => onPreview(value === "column" || (value === "flex" && computed("display") === "flex") ? "flex-direction" : "display", value === "column" ? "column" : value === "flex" && computed("display") === "flex" ? "row" : value)}
            ><Icon size={16} /></button>;
        })}
      </div>
      <div className="vd-field-grid">{field("W", "width")}{field("H", "height")}{field("Gap", "gap")}{field("Padding", "padding")}</div>
      {computed("display") === "flex" && <div className="vd-field-grid">{select("Align", "align-items", ["normal", "start", "center", "end", "stretch", "baseline"])}
        {select("Justify", "justify-content", ["normal", "start", "center", "end", "space-between", "space-around", "space-evenly"])}</div>}
      {computed("display") === "grid" && field("Columns", "grid-template-columns")}
      {field("Margin", "margin")}
    </section>
    {textElement && <section className="vd-inspector-section">
      <h3>Typography</h3>
      {select("Font family", "font-family", ["system-ui", "Arial, sans-serif", "Georgia, serif", "monospace", "Verdana, sans-serif"])}
      <div className="vd-field-grid">{field("Font size", "font-size")}
        {select("Weight", "font-weight", ["normal", "400", "500", "600", "700", "800", "900"])}
      </div>
      {field("Line height", "line-height")}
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
    <details className="vd-inspector-section"><summary>Effects</summary>{field("Opacity", "opacity")}</details>
    <p className="vd-inspector-note"><AlignHorizontalDistributeCenter size={14} /> Changes preview as inline styles. Apply to save to source.</p>
  </>;
}
