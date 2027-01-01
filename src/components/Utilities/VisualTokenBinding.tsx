import { useMemo, useState } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { visualTokens } from "../../runtime/visualDev/tokens";

export function VisualTokenBinding({ project, disabled, onPreview }: {
  project: SandboxProject; disabled: boolean; onPreview: (property: string, token: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [property, setProperty] = useState("color");
  const [token, setToken] = useState("");
  const tokens = useMemo(() => open ? visualTokens(project) : [], [open, project]);
  return <details className="vd-advanced" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>Bind design token</summary>
    {open && (tokens.length ? <>
      <label>Property<select value={property} disabled={disabled} onChange={e => setProperty(e.target.value)}>
        {["color", "background-color", "border-color", "font-size", "font-family", "font-weight", "padding", "margin", "gap", "border-radius", "width", "height", "box-shadow"].map(p => <option key={p}>{p}</option>)}
      </select></label>
      <label>Token<select value={tokens.some(t => t.name === token) ? token : ""} disabled={disabled} onChange={e => setToken(e.target.value)}>
        <option value="">Choose token</option>{tokens.map(t => <option key={t.name} value={t.name}>{t.name}</option>)}
      </select></label>
      <button type="button" disabled={disabled || !tokens.some(t => t.name === token)} onClick={() => onPreview(property, token)}>Preview binding</button>
    </> : <p>No global tokens available.</p>)}
  </details>;
}
