import { useState } from "react";
import { snippet, nextSnippetField, hasNextSnippetField } from "@codemirror/autocomplete";
import { undo, redo } from "@codemirror/commands";
import type { EditorView } from "@codemirror/view";
import { structures, type Language, type Structure } from "../../runtime/mobileCodeStructures";
import "./mobileCodeInput.css";

function snippetText(template: string) {
  let index = 0;
  return template.replace(/«([^»]*)»/g, (_, value: string) => "${" + (++index) + ":" + value + "}");
}

export function MobileCodeInput({ language, getEditor }: { language: Language; getEditor: () => EditorView | null }) {
  const [expanded, setExpanded] = useState(false);
  const [category, setCategory] = useState<"Structure" | "Expressions">("Structure");
  const insert = (item: Structure) => {
    const view = getEditor();
    if (!view || view.state.readOnly) return;
    const range = view.state.selection.main;
    snippet(snippetText(item.template))(view, null, range.from, range.to);
    view.focus();
  };
  const action = (fn: (view: EditorView) => unknown) => {
    const view = getEditor();
    if (view && !view.state.readOnly) { fn(view); view.focus(); }
  };
  const available = structures.filter(item => item.languages.includes(language));
  const symbolOrder = ["(", "[", "{", ";", ":", '"', "=", "<", ">"];
  const symbols = symbolOrder.flatMap(label => available.filter(item => item.category === "Symbols" && item.label === label));
  const button = (item: Structure) => <button type="button" key={item.label} onPointerDown={event => event.preventDefault()} onClick={() => insert(item)}>{item.label}</button>;
  return <div className="rn-mobile-code-input" aria-label="Mobile code shortcuts">
    <div className="rn-mobile-code-strip">
      <button type="button" aria-expanded={expanded} onPointerDown={event => event.preventDefault()} onClick={() => setExpanded(!expanded)}>Insert</button>
      {symbols.map(button)}
      <button type="button" onPointerDown={event => event.preventDefault()} onClick={() => action(undo)}>Undo</button>
      <button type="button" onPointerDown={event => event.preventDefault()} onClick={() => action(redo)}>Redo</button>
      <button type="button" onPointerDown={event => event.preventDefault()} onClick={() => action(view => { if (hasNextSnippetField(view.state)) nextSnippetField(view); })}>Next field</button>
      <button type="button" onPointerDown={event => event.preventDefault()} onClick={() => action(view => { const r = view.state.selection.main; view.dispatch({ changes: { from: r.from, to: r.to, insert: "  " }, selection: { anchor: r.from + 2 } }); })}>Indent</button>
    </div>
    {expanded && <div className="rn-mobile-code-palette">
      {(["Structure", "Expressions"] as const).map(c => <button type="button" key={c} aria-pressed={category === c} onPointerDown={event => event.preventDefault()} onClick={() => setCategory(c)}>{c}</button>)}
      <div>{available.filter(item => item.category === category).map(button)}</div>
    </div>}
  </div>;
}
