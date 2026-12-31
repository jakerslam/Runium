import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { EditorState, StateField, StateEffect } from "@codemirror/state";
import { EditorView, keymap, lineNumbers } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, undo, redo } from "@codemirror/commands";
import { autocompletion, closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { javascript } from "@codemirror/lang-javascript";
import { expandTemplate, structures, type Language, type Structure } from "./structures";
import "./style.css";

type Candidate = "A" | "B" | "C" | "D" | "E";
const names = { A: "Syntax toolbar", B: "Code palette", C: "Coding keyboard", D: "Contextual composer", E: "Hybrid" };
const setStops = StateEffect.define<{ from: number; to: number }[]>();
const stopsField = StateField.define<{ from: number; to: number }[]>({
  create: () => [],
  update(stops, tr) {
    for (const effect of tr.effects) if (effect.is(setStops)) return effect.value;
    return tr.docChanged ? stops.map(s => ({ from: tr.changes.mapPos(s.from, -1), to: tr.changes.mapPos(s.to, 1) })) : stops;
  }
});
function nextStop(view: EditorView) {
  const stops = view.state.field(stopsField);
  const current = view.state.selection.main;
  const next = stops.find(s => s.from > current.from);
  if (!next) return false;
  view.dispatch({ selection: { anchor: next.from, head: next.to }, scrollIntoView: true });
  return true;
}
function App() {
  const [candidate, setCandidate] = useState<Candidate>("A");
  const [language, setLanguage] = useState<Language>("js");
  const [expanded, setExpanded] = useState(false);
  const [category, setCategory] = useState("Structure");
  const [count, setCount] = useState(0);
  const [shift, setShift] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView | null>(null);
  const docs = useRef<Record<Language, string>>({ html: "", css: "", js: "" });
  const [context, setContext] = useState("");
  useEffect(() => {
    const view = new EditorView({ parent: host.current!, state: EditorState.create({
      doc: docs.current[language],
      extensions: [lineNumbers(), history(), closeBrackets(), autocompletion(), stopsField,
        language === "html" ? html() : language === "css" ? css() : javascript(),
        keymap.of([{ key: "Tab", run: nextStop }, ...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap]),
        EditorView.contentAttributes.of({ "aria-label": "Tournament code editor", spellcheck: "false" }),
        EditorView.updateListener.of(update => {
          docs.current[language] = update.state.doc.toString();
          if (update.selectionSet || update.docChanged) {
            const pos = update.state.selection.main.head;
            setContext(update.state.doc.sliceString(Math.max(0, pos - 20), pos));
          }
        })]
    }) });
    editor.current = view;
    return () => { view.destroy(); editor.current = null; };
  }, [language]);
  useEffect(() => {
    const content = editor.current?.contentDOM;
    if (content) content.setAttribute("inputmode", candidate === "C" ? "none" : "text");
  }, [candidate, language]);
  function key(value: string) {
    const view = editor.current;
    if (!view) return;
    const range = view.state.selection.main;
    const from = value === "Backspace" && range.empty ? Math.max(0, range.from - 1) : range.from;
    const insert = value === "Backspace" ? "" : value === "Space" ? " " : value;
    view.dispatch({ changes: { from, to: range.to, insert }, selection: { anchor: from + insert.length }, userEvent: "input.type" });
    view.focus();
    setShift(false);
  }
  function insert(template: string) {
    const view = editor.current;
    if (!view) return;
    const { insert, stops } = expandTemplate(template);
    const range = view.state.selection.main;
    const positions = stops.map(s => ({ from: range.from + s.from, to: range.from + s.to }));
    const first = positions[0] ?? { from: range.from + insert.length, to: range.from + insert.length };
    view.dispatch({ changes: { from: range.from, to: range.to, insert }, selection: { anchor: first.from, head: first.to }, effects: setStops.of(positions), scrollIntoView: true, userEvent: "input.insert" });
    view.focus();
  }
  const items = structures.filter(s => s.languages.includes(language));
  const symbols = items.filter(s => s.category === "Symbols");
  const contextual = [...items.filter(s => s.category !== "Symbols")].sort((a,b) => {
    const preferred = language === "js" && /\b(if|else)\s*\(?[^\n]*$/.test(context) ? "If/else" : language === "css" && context.includes("{") ? "Declaration" : "";
    return Number(b.label === preferred) - Number(a.label === preferred);
  });
  const button = (s: Structure) => <button key={s.label} onPointerDown={e => e.preventDefault()} onClick={() => insert(s.template)}>{s.label}</button>;
  const actions = <><button onPointerDown={e => e.preventDefault()} onClick={() => { if(editor.current) undo(editor.current); }}>Undo</button>
    <button onPointerDown={e => e.preventDefault()} onClick={() => { if(editor.current) redo(editor.current); }}>Redo</button>
    <button onPointerDown={e => e.preventDefault()} onClick={() => { if(editor.current) { nextStop(editor.current); editor.current.focus(); } }}>Next field</button></>;
  const palette = <div className="palette">
    {["Structure", "Expressions", "Symbols"].map(c => <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)}>{c}</button>)}
    <div className="choices">{(candidate === "E" && category === "Structure" ? contextual : items.filter(s => s.category === category)).map(button)}</div>
  </div>;
  return <main><h1>Mobile input tournament</h1>
    <nav aria-label="Candidate">{(Object.keys(names) as Candidate[]).map(c => <button key={c} aria-pressed={candidate === c} onClick={() => { setCandidate(c); setExpanded(false); }}>{c} · {names[c]}</button>)}</nav>
    <label>Language <select value={language} onChange={e => { setLanguage(e.target.value as Language); setExpanded(false); }}><option value="html">HTML</option><option value="css">CSS</option><option value="js">JavaScript</option></select></label>
    <section className="editor" aria-label="Candidate editor"><div ref={host} className="host" />
      {(candidate === "A" || candidate === "E") && <div className="strip" aria-label="Syntax shortcuts">{symbols.map(button)}{actions}</div>}
      {candidate === "B" && <><button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>Code palette</button>{expanded && <>{palette}{actions}</>}</>}
      {candidate === "C" && <div className="coding-keys" aria-label="Coding keyboard">
        <div className="keyboard">{[...symbols, ...contextual].map(button)}</div>
        {["qwertyuiop", "asdfghjkl", "zxcvbnm"].map(row => <div className="key-row" key={row}>
          {[...row].map(letter => <button key={letter} onPointerDown={e => e.preventDefault()} onClick={() => key(shift ? letter.toUpperCase() : letter)}>{shift ? letter.toUpperCase() : letter}</button>)}
        </div>)}
        <div className="key-row"><button aria-pressed={shift} onPointerDown={e => e.preventDefault()} onClick={() => setShift(!shift)}>Shift</button>
          {["Space", "Backspace"].map(k => <button key={k} onPointerDown={e => e.preventDefault()} onClick={() => key(k)}>{k}</button>)}</div>{actions}
      </div>}
      {candidate === "D" && <div className="composer" aria-label="Contextual suggestions">{contextual.map(button)}{symbols.slice(0, 5).map(button)}{actions}</div>}
      {candidate === "E" && <><button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>Insert structure</button>{expanded && palette}</>}
    </section>
    <p>Experimental fixture. Native typing and selection remain available.</p>
    <button onClick={() => setCount(n => n + 1)}>Mark checkpoint {count}</button>
  </main>;
}
createRoot(document.getElementById("root")!).render(<App />);
