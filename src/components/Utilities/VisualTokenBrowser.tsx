import { useEffect, useMemo, useRef, useState } from "react";
import { SwatchBook } from "lucide-react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { visualTokens, visualTokenUsages } from "../../runtime/visualDev/tokens";
import { studioProjectRevisionId } from "../../runtime/codeStudioRevision";

export type TokenChange = { kind: "value" | "rename"; name: string; value: string; revision: string };
export function VisualTokenBrowser({ project, disabled, onChange }: {
  project: SandboxProject; disabled: boolean; onChange: (change: TokenChange) => Promise<boolean>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const baseline = useRef(project);
  const [open, setOpen] = useState(false);
  const tokens = useMemo(() => open ? visualTokens(project) : [], [project, open]);
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  const [nextName, setNextName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState<TokenChange["kind"] | null>(null);
  const selected = tokens.find(token => token.name === name);
  const usages = useMemo(() => open && name ? visualTokenUsages(project, name) : [], [open, name, project]);
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);
  useEffect(() => {
    if (open && !name && tokens[0]) { setName(tokens[0].name); setValue(tokens[0].value); setNextName(tokens[0].name); }
  }, [open, name, tokens]);
  function select(next: string) {
    const token = tokens.find(item => item.name === next);
    setName(next); setValue(token?.value ?? ""); setNextName(next); setError(""); setPending(null);
  }
  async function apply(kind: TokenChange["kind"]) {
    setSaving(true); setError("");
    try {
      if (await onChange({ kind, name, value: kind === "rename" ? nextName : value, revision: await studioProjectRevisionId(baseline.current) })) {
        dialog.current?.close(); setOpen(false);
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save token."); }
    finally { setSaving(false); }
  }
  return <>
    <button type="button" disabled={disabled} onClick={() => { baseline.current = project; setOpen(true); }}
      title="Project design tokens"><SwatchBook size={16} /> Tokens</button>
    {open && <dialog ref={dialog} className="vd-token-dialog" aria-labelledby="vd-token-title"
      onClose={() => { setOpen(false); setPending(null); setName(""); }} onCancel={e => { if (saving) e.preventDefault(); }}>
      <h2 id="vd-token-title">Project tokens</h2>
      <p>Global CSS custom properties. Changes can affect every use of a token.</p>
      {tokens.length ? <>
        <label>Token<select value={name} disabled={saving} onChange={e => select(e.target.value)}>
          {tokens.map(token => <option key={token.name} value={token.name}>{token.name}</option>)}
        </select></label>
        {selected && <p>{selected.path}{selected.aliases.length ? " · Uses " + selected.aliases.join(", ") : ""}</p>}
        <details><summary>CSS usages ({usages.length})</summary>
          <ul>{usages.slice(0, 50).map((usage, i) => <li key={i}>{usage.path} · {usage.selector} · {usage.property}</li>)}</ul>
          {usages.length > 50 && <p>Showing the first 50 usages.</p>}
        </details>
        <label>Value<input value={value} disabled={saving} onChange={e => { setValue(e.target.value); setPending(null); }} /></label>
        <button type="button" disabled={saving || !selected || value === selected.value} onClick={() => setPending("value")}>Update value</button>
        <label>Name<input value={nextName} disabled={saving} onChange={e => { setNextName(e.target.value); setPending(null); }} /></label>
        <button type="button" disabled={saving || !selected || nextName === name} onClick={() => setPending("rename")}>Rename references</button>
        {pending && <div className="vd-token-confirm"><p role="status">{pending === "rename" ? "Rename this token and all supported references?" : "Update this token everywhere it is used?"}</p>
          <button type="button" disabled={saving} onClick={() => void apply(pending)}>Confirm shared change</button>
          <button type="button" disabled={saving} onClick={() => setPending(null)}>Cancel</button></div>}
      </> : <p>No unambiguous global CSS tokens found. Define a custom property in a top-level :root rule to get started.</p>}
      {error && <p role="alert">{error}</p>}
      <footer><button type="button" disabled={saving} onClick={() => dialog.current?.close()}>Close</button></footer>
    </dialog>}
  </>;
}
