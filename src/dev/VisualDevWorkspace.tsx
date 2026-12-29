import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlignCenter, ArrowLeft, Circle, Hand, Layers, Maximize2, Minus, Move, MousePointer2, Plus, Redo2, Search, Square, Type, Undo2 } from "lucide-react";
import { buildSandboxedSrcDoc, makeProject, type SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { compileSandboxProject } from "../components/Utilities/codePlaygroundCompiler";
import { loadLibraryProject, loadLibraryProjects, loadSandboxProjects, saveSandboxProjects } from "../components/Utilities/codePlaygroundStorage";
import { studioProjectRevisionId } from "../runtime/codeStudioRevision";
import { mapVisualHtml, type VisualMap, type VisualRef } from "../runtime/visualDev/html";
import { readVisualObservation, visualBridgeScript, type VisualObservation } from "../runtime/visualDev/bridge";
import { planVisualEdit, type VisualRequest, type VisualOperation } from "../runtime/visualDev/operations";
import { VisualTransaction } from "../runtime/visualDev/transaction";
import "./visualDevWorkspace.css";
import { makeVisualDashboardStudy } from "./visualDevStudies";

type Build = { map: VisualMap; session: string; id: string; revision: string };
type Selection = { ref: VisualRef; observation?: VisualObservation };
const errorText = (e: unknown) => e instanceof Error ? e.message : String(e);
const clamp = (n: number) => Math.max(.1, Math.min(2, n));

function colorHex(value: string) {
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  const rgb = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*[\d.]+)?\)$/.exec(value);
  return rgb ? "#" + rgb.slice(1, 4).map(n => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("") : "#000000";
}
function PropertyField({ label, value, disabled, onApply }: { label: string; value: string; disabled: boolean; onApply: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  const scrub = useRef<{ x: number; n: number; unit: string; next: string } | null>(null);
  useEffect(() => setDraft(value), [value]);
  const numeric = /^(-?\d+(?:\.\d+)?)(px|deg|%)?$/.exec(value);
  const color = label === "Fill" || label === "Color" || label === "Border color";
  return <form className="vd-field" onSubmit={e => { e.preventDefault(); if (draft !== value) onApply(draft); }}>
    <label><span className={numeric ? "vd-scrub" : undefined}
      onPointerDown={e => {
        if (!numeric || disabled || e.button !== 0) return;
        e.preventDefault(); scrub.current = { x: e.clientX, n: Number(numeric[1]), unit: numeric[2] ?? "", next: value };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e => {
        const r = scrub.current; if (!r) return;
        r.next = Math.round(r.n + (e.clientX - r.x) * (e.shiftKey ? 10 : 1)) + r.unit; setDraft(r.next);
      }}
      onPointerUp={() => { const r = scrub.current; scrub.current = null; if (r && r.next !== value) onApply(r.next); }}
      onPointerCancel={() => { scrub.current = null; setDraft(value); }}>{label}</span>
      <input value={draft} disabled={disabled} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === "Escape") { setDraft(value); e.currentTarget.blur(); } }} />
    </label>
    {color && <input className="vd-color" type="color" aria-label={label + " color picker"} disabled={disabled} value={colorHex(draft)} onChange={e => setDraft(e.target.value)} />}
    {draft !== value && <button disabled={disabled} type="submit" aria-label={`Apply ${label}`}>Apply</button>}
  </form>;
}

export default function VisualDevWorkspace() {
  const [projects, setProjects] = useState<SandboxProject[]>([]);
  const [project, setProject] = useState<SandboxProject | null>(null);
  const [build, setBuild] = useState<Build | null>(null);
  const [srcDoc, setSrcDoc] = useState("");
  const [selection, setSelection] = useState<Selection[]>([]);
  const [mode, setMode] = useState<"select" | "hand" | "move" | "interact">("select");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 24, y: 24 });
  const [width, setWidth] = useState(1000);
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState("Loading projects…");
  const [busy, setBusy] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const live = useRef<Build | null>(null);
  const urls = useRef<string[]>([]);
  const tx = useRef(new VisualTransaction());
  const restoreKeys = useRef<string[]>([]);
  const resize = useRef<{ axis: "width" | "height"; start: number; initial: number; value: number } | null>(null);
  const move = useRef<{ x: number; y: number; dx: number; dy: number; baseX: number; baseY: number; rotation: number } | null>(null);
  const [resizeValue, setResizeValue] = useState<{ axis: "width" | "height"; value: number } | null>(null);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const modeRef = useRef(mode); modeRef.current = mode;
  const send = useCallback((type: string, extra: Record<string, unknown> = {}) => {
    const b = live.current;
    if (b) frame.current?.contentWindow?.postMessage({ type, session: b.session, buildId: b.id, ...extra }, "*");
  }, []);
  const load = useCallback(async () => {
    const list = await loadLibraryProjects();
    setProjects(list);
    const id = new URLSearchParams(location.search).get("project");
    if (id) {
      const all = await loadSandboxProjects() ?? [];
      const p = all.find(x => x.id === id);
      if (p) setProject(p); else setNotice("Project unavailable.");
    } else setNotice("Choose an HTML project or create a disposable study.");
  }, []);
  useEffect(() => { void load().catch(e => setNotice(errorText(e))); }, [load]);
  useEffect(() => {
    if (!project) return;
    let cancelled = false;
    live.current = null; setBuild(null); setSelection([]); setSrcDoc("");
    void (async () => {
      const file = project.files.find(f => f.name === "index.html" && !f.unloaded);
      if (!file) throw new Error("Visual Dev currently requires an authored index.html file.");
      const revision = await studioProjectRevisionId(project);
      const id = crypto.randomUUID(), session = crypto.randomUUID();
      const map = mapVisualHtml(file.content, { projectId: project.id, fileId: file.id, path: file.name, revision, buildId: id });
      const compiled = await compileSandboxProject(project);
      const result = buildSandboxedSrcDoc({ ...compiled, files: compiled.files.map(f => f.id === file.id ? { ...f, content: map.instrumented } : f) }, session);
      if (cancelled) { result.blobUrls.forEach(URL.revokeObjectURL); return; }
      urls.current.forEach(URL.revokeObjectURL); urls.current = result.blobUrls;
      const next = { map, session, id, revision };
      live.current = next; setBuild(next);
      setSrcDoc(result.srcDoc.replace("</body>", visualBridgeScript(session, id) + "</body>"));
      setNotice(previous => previous === "Loading projects…" ? "Ready · local source" : previous);
    })().catch(e => { if (!cancelled) setNotice(errorText(e)); });
    return () => { cancelled = true; };
  }, [project]);
  useEffect(() => () => urls.current.forEach(URL.revokeObjectURL), []);
  useEffect(() => {
    const receive = (e: MessageEvent) => {
      const b = live.current;
      if (!b) return;
      if (e.source === frame.current?.contentWindow && e.data?.session === b.session && e.data?.buildId === b.id) {
        if (e.data.type === "runium-visual-tool" && ["v", "h", "m"].includes(e.data.key)) {
          const tool = ({ v: "select", h: "hand", m: "move" } as const)[e.data.key as "v" | "h" | "m"];
          if (tool) setMode(tool);
          return;
        }
        if (e.data.type === "runium-visual-zoom" && Number.isFinite(e.data.delta) && Math.abs(e.data.delta) <= 100) {
          setZoom(z => clamp(z - e.data.delta * .002)); return;
        }
      }
      const result = readVisualObservation(e, frame.current?.contentWindow ?? null, b.session, b.id, b.map, b.revision);
      if (!result) return;
      if (e.data.type === "runium-visual-geometry") {
        if (result.ref) setSelection(old => old.map(s => s.ref.key === result.ref!.key ? { ...s, observation: result.observation } : s));
        return;
      }
      if (e.data.type !== "runium-visual-selection") return;
      if (!result.ref) { setSelection([]); setNotice("Runtime element · source editing unavailable"); return; }
      const ref = result.ref;
      setSelection(old => result.observation.additive
        ? old.some(s => s.ref.key === ref.key) ? old.filter(s => s.ref.key !== ref.key) : [...old, { ref, observation: result.observation }]
        : [{ ref, observation: result.observation }]);

    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);
  useEffect(() => {
    const shortcuts = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement || (e.target as HTMLElement)?.isContentEditable) return;
      const tool = ({ v: "select", h: "hand", m: "move" } as const)[e.key.toLowerCase() as "v" | "h" | "m"];
      if (tool && project) { e.preventDefault(); setMode(tool); }
    };
    window.addEventListener("keydown", shortcuts);
    return () => window.removeEventListener("keydown", shortcuts);
  }, [project]);
  useEffect(() => { send("runium-visual-mode", { enabled: mode !== "interact" }); }, [mode, send, build]);
  const read = async () => {
    const all = await loadSandboxProjects() ?? [];
    const p = all.find(x => x.id === project?.id);
    if (!p) throw new Error("Project unavailable.");
    return p;
  };
  const persist = async (before: SandboxProject, after: SandboxProject) => {
    const all = await loadSandboxProjects() ?? [];
    const found = all.find(p => p.id === before.id);
    if (!found || await studioProjectRevisionId(found) !== await studioProjectRevisionId(before)) throw new Error("Project changed elsewhere. Reopen it before editing.");
    await saveSandboxProjects(all.map(p => p.id === before.id ? after : p), all);
    if ("BroadcastChannel" in window) {
      const channel = new BroadcastChannel("lycium-code-studio-projects");
      channel.postMessage({ type: "reload-projects" }); channel.close();
    }
    setProject(after);
  };
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try { await fn(); } catch (e) { setNotice(errorText(e)); } finally { setBusy(false); }
  };
  const apply = (request: VisualRequest) => void run(async () => {
    if (!selection.length) throw new Error("Select an authored element first.");
    const before = await read();
    const ops = await Promise.all(selection.map(s => planVisualEdit(before, s.ref, request)));
    const op: VisualOperation = { ...ops[0]!, edits: ops.flatMap(o => o.edits), description: "Visual selection edit" };
    tx.current.begin(op);
    const keys = selection.map(s => {
      const offset = Number(s.ref.key);
      const shift = op.edits.filter(e => e.fileId === s.ref.fileId && e.end <= offset).reduce((n, e) => n + e.replacement.length - (e.end - e.start), 0);
      return String(offset + shift);
    });
    await tx.current.commit(read, persist);
    restoreKeys.current = keys;
    setNotice("Saved to project.");
  });
  const reverse = (direction: "undo" | "redo") => void run(async () => {
    restoreKeys.current = []; await tx.current.reverse(direction, read, persist); setNotice(direction + " saved.");
  });
  const choose = (p: SandboxProject) => {
    restoreKeys.current = []; tx.current = new VisualTransaction(); setProject(p); setMode("select"); setNotice("Ready · local source");
    history.replaceState(null, "", `/__visual-dev/workspace?project=${encodeURIComponent(p.id)}`);
  };
  const create = (dashboard = false) => void run(async () => {
    const all = await loadSandboxProjects() ?? [];
    const p = dashboard ? makeVisualDashboardStudy() : makeProject("Visual Dev design study", "website");
    await saveSandboxProjects([...all, p], all);
    setProjects([...projects, p]); choose(p);
  });
  const selectLayer = (ref: VisualRef, additive: boolean) => send("runium-visual-select", { key: ref.key, additive });
  const fit = () => {
    if (!canvas.current) return;
    const rect = canvas.current.getBoundingClientRect();
    const z = clamp(Math.min((rect.width - 48) / width, (rect.height - 48) / 650));
    setZoom(z); setPan({ x: (rect.width - width * z) / 2, y: (rect.height - 650 * z) / 2 });
  };
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const z = clamp(Math.min((rect.width - 48) / width, (rect.height - 48) / 650));
      setZoom(z); setPan({ x: (rect.width - width * z) / 2, y: (rect.height - 650 * z) / 2 });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [Boolean(project), width]);
  const refs = useMemo(() => [...build?.map.refs.values() ?? []], [build]);
  const visible = (ref: VisualRef) => {
    if (query) return ref.tag.toLowerCase().includes(query.toLowerCase()) || (ref.attributeValues.class ?? "").toLowerCase().includes(query.toLowerCase()) || (ref.attributeValues.id ?? "").toLowerCase().includes(query.toLowerCase());
    let p = ref.parent;
    while (p) { if (collapsed.has(p)) return false; p = build?.map.refs.get(p)?.parent; }
    return true;
  };
  const startResize = (e: React.PointerEvent<HTMLButtonElement>, axis: "width" | "height") => {
    if (!primary?.observation || busy) return;
    e.stopPropagation();
    const initial = parseFloat(primary.observation.computed[axis] ?? "");
    if (!Number.isFinite(initial)) return;
    resize.current = { axis, start: axis === "width" ? e.clientX : e.clientY, initial, value: initial };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const moveResize = (e: React.PointerEvent<HTMLButtonElement>) => {
    const r = resize.current;
    if (!r) return;
    const delta = ((r.axis === "width" ? e.clientX : e.clientY) - r.start) / zoom;
    r.value = Math.max(1, Math.round(r.initial + delta));
    setResizeValue({ axis: r.axis, value: r.value });
    send("runium-visual-try", { key: primary?.ref.key, request: { kind: "style", property: r.axis, value: r.value + "px" } });
  };
  const endResize = (cancel: boolean) => {
    const r = resize.current;
    resize.current = null; setResizeValue(null); send("runium-visual-reset");
    if (r && !cancel && r.value !== r.initial) apply({ kind: "style", property: r.axis, value: r.value + "px" });
  };
  const transformParts = () => {
    if (!primary?.observation) return null;
    const style = primary.ref.attributeValues.style ?? "";
    const match = /(?:^|;)\s*transform\s*:\s*([^;]+)/i.exec(style);
    if (!match) return primary.observation.computed.transform === "none" ? { x: 0, y: 0, rotation: 0 } : null;
    const parts = /^translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)\s+rotate\((-?[\d.]+)deg\)$/.exec(match[1]!.trim());
    return parts ? { x: Number(parts[1]), y: Number(parts[2]), rotation: Number(parts[3]) } : null;
  };
  const transformValue = (x: number, y: number, rotation: number) => `translate(${x}px, ${y}px) rotate(${rotation}deg)`;
  const startMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const parts = transformParts();
    if (!parts || busy) { setNotice("This transform cannot be safely edited."); return; }
    e.stopPropagation();
    move.current = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, baseX: parts.x, baseY: parts.y, rotation: parts.rotation };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const updateMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const m = move.current;
    if (!m) return;
    m.dx = Math.round((e.clientX - m.x) / zoom); m.dy = Math.round((e.clientY - m.y) / zoom);
    send("runium-visual-try", { key: primary?.ref.key, request: { kind: "style", property: "transform", value: transformValue(m.baseX + m.dx, m.baseY + m.dy, m.rotation) } });
  };
  const endMove = (cancel: boolean) => {
    const m = move.current; move.current = null; send("runium-visual-reset");
    if (m && !cancel && (m.dx || m.dy)) apply({ kind: "style", property: "transform", value: transformValue(m.baseX + m.dx, m.baseY + m.dy, m.rotation) });
  };
  const primary = selection.length === 1 ? selection[0] : undefined;
  const c = primary?.observation?.computed ?? {};
  const field = (label: string, property: string, key: string) => <PropertyField key={`${primary?.ref.key}-${property}`} label={label} value={c[key] ?? ""} disabled={busy || !selection.length} onApply={value => apply({ kind: "style", property, value })} />;
  return <main className="vd-workspace">
    <header className="vd-header"><a href="/"> <ArrowLeft size={16} /> Runium</a><strong>Visual Dev</strong><span className="vd-badge">Experimental</span>
      <span className="vd-spacer" />
      {project && <a href={`/#/studio/${encodeURIComponent(project.id)}`}>Open in Pro Dev</a>}
    </header>
    {!project ? <section className="vd-picker"><h1>Visual Dev workspace</h1><p>Choose a local project with an index.html file.</p>
      {projects.map(p => <button key={p.id} onClick={() => void run(async () => { choose(await loadLibraryProject(p.id)); })}>{p.name}</button>)}
      <button onClick={() => create()} disabled={busy}>Create disposable design study</button>
      <button onClick={() => create(true)} disabled={busy}>Create dashboard study</button><p role="status">{notice}</p>
    </section> : <>
      <nav className="vd-toolbar" aria-label="Canvas tools">
        <button aria-label="Select tool" title="Select tool (V)" aria-pressed={mode === "select"} onClick={() => setMode("select")}><MousePointer2 size={17}/></button>
        <button aria-label="Hand tool" title="Hand tool (H)" aria-pressed={mode === "hand"} onClick={() => setMode("hand")}><Hand size={17}/></button>
        <button aria-label="Move tool" title="Move selected layer (M)" aria-pressed={mode === "move"} onClick={() => setMode("move")}><Move size={17}/></button>
        <button aria-pressed={mode === "interact"} onClick={() => setMode(mode === "interact" ? "select" : "interact")}>Interact</button>
        <span className="vd-divider"/>
        <button title="Insert rectangle inside selected container" aria-label="Insert rectangle" disabled={!primary || busy} onClick={() => apply({ kind: "insert", shape: "rectangle" })}><Square size={17}/></button>
        <button title="Insert ellipse inside selected container" aria-label="Insert ellipse" disabled={!primary || busy} onClick={() => apply({ kind: "insert", shape: "ellipse" })}><Circle size={17}/></button>
        <button title="Insert text inside selected container" aria-label="Insert text" disabled={!primary || busy} onClick={() => apply({ kind: "insert", shape: "text" })}><Type size={17}/></button>
        <span className="vd-divider"/>
        <button aria-label="Undo" disabled={busy} onClick={() => reverse("undo")}><Undo2 size={17}/></button>
        <button aria-label="Redo" disabled={busy} onClick={() => reverse("redo")}><Redo2 size={17}/></button>
        <span className="vd-spacer"/>
        <label>Viewport <select value={width} onChange={e => setWidth(Number(e.target.value))}><option value={375}>Mobile · 375</option><option value={768}>Tablet · 768</option><option value={1000}>Desktop · 1000</option><option value={1440}>Wide · 1440</option></select></label>
        <button aria-label="Zoom out" onClick={() => setZoom(z => clamp(z - .1))}><Minus size={15}/></button>
        <button title="Actual size" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
        <button aria-label="Zoom in" onClick={() => setZoom(z => clamp(z + .1))}><Plus size={15}/></button>
        <button aria-label="Fit canvas" title="Fit canvas" onClick={fit}><Maximize2 size={16}/></button>
      </nav>
      <div className="vd-body">
        <aside className="vd-layers"><h2><Layers size={16}/> Layers</h2>
          <label className="vd-search"><Search size={15}/><input placeholder="Search layers" value={query} onChange={e => setQuery(e.target.value)}/></label>
          <div className="vd-layer-list">{refs.filter(visible).map(ref => <div key={ref.key} className="vd-layer" data-selected={selection.some(s => s.ref.key === ref.key)} style={{ paddingLeft: query ? 4 : 4 + (() => { let n = 0, p = ref.parent; while (p) { n++; p = build?.map.refs.get(p)?.parent; } return Math.min(n, 8) * 12; })() }}>
            <button className="vd-expand" aria-label={`${collapsed.has(ref.key) ? "Expand" : "Collapse"} ${ref.tag}`} disabled={!ref.children.length} onClick={() => setCollapsed(old => { const n = new Set(old); if (n.has(ref.key)) n.delete(ref.key); else n.add(ref.key); return n; })}>{ref.children.length ? collapsed.has(ref.key) ? "›" : "⌄" : "·"}</button>
            <button className="vd-layer-name" onClick={e => selectLayer(ref, e.shiftKey)}>{ref.attributeValues.id ? `${ref.tag}#${ref.attributeValues.id}` : ref.tag}</button>
          </div>)}</div>
        </aside>
        <div ref={canvas} className="vd-canvas" onWheel={e => { if (e.ctrlKey || e.metaKey) setZoom(z => clamp(z - e.deltaY * .002)); }}
          onPointerMove={e => { if (drag.current) setPan({ x: drag.current.px + e.clientX - drag.current.x, y: drag.current.py + e.clientY - drag.current.y }); }}
          onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
          <div className="vd-plane" style={{ width, height: 650, transform: `translate(${pan.x}px,${pan.y}px) scale(${zoom})` }}>
            <iframe ref={frame} title="Visual Dev canvas" sandbox="allow-scripts" srcDoc={srcDoc} onLoad={() => {
              send("runium-visual-mode", { enabled: modeRef.current !== "interact" });
              const keys = restoreKeys.current; restoreKeys.current = [];
              keys.filter(key => live.current?.map.refs.has(key)).forEach((key, i) => send("runium-visual-select", { key, additive: i > 0 }));
            }}/>
            {mode !== "interact" && selection.map(s => s.observation && <div key={s.ref.key} className="vd-outline" style={{ left: s.observation.rect.x, top: s.observation.rect.y, width: s.observation.rect.width, height: s.observation.rect.height }}>
              {primary && mode === "move" && <button className="vd-move-handle" aria-label="Drag selected layer" onPointerDown={startMove} onPointerMove={updateMove} onPointerUp={() => endMove(false)} onPointerCancel={() => endMove(true)}/>}
              {primary && mode !== "move" && (["width", "height"] as const).map(axis => <button key={axis} className={`vd-resize vd-resize-${axis}`}
                aria-label={`Drag to resize ${axis}`} title={resizeValue?.axis === axis ? resizeValue.value + "px" : `Resize ${axis}`}
                onPointerDown={e => startResize(e, axis)} onPointerMove={moveResize} onPointerUp={() => endResize(false)}
                onPointerCancel={() => endResize(true)}/>)}
            </div>)}
          </div>
          {mode === "hand" && <div className="vd-hand" onPointerDown={e => { drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }; e.currentTarget.setPointerCapture(e.pointerId); }}/>}
        </div>
        <aside className="vd-inspector"><h2><AlignCenter size={16}/> Properties</h2>
          {!selection.length && <p>Select a layer to inspect its properties.</p>}
          {selection.length > 1 && <p>{selection.length} layers selected. Shared properties apply to all selected layers.</p>}
          {selection.length > 0 && <>
            {primary && <p className="vd-selection-name">{primary.ref.tag} · {primary.ref.path}</p>}
            {primary?.ref.text && <section><h3>Text</h3><PropertyField key={primary.ref.key + "-text"} label="Content" value={primary.observation?.text ?? ""} disabled={busy} onApply={value => apply({ kind: "text", value })}/></section>}
            {primary && transformParts() && <section><h3>Transform</h3><PropertyField label="Rotation" value={String(transformParts()!.rotation)} disabled={busy} onApply={value => {
              const n = Number(value); const p = transformParts();
              if (p && value.trim() && Number.isFinite(n) && Math.abs(n) <= 36000) apply({ kind: "style", property: "transform", value: transformValue(p.x, p.y, n) });
              else setNotice("Enter a valid angle.");
            }}/></section>}
            <section><h3>Dimensions</h3>{field("Width", "width", "width")}{field("Height", "height", "height")}</section>
            <section><h3>Layout</h3>{field("Display", "display", "display")}
              {["flex", "inline-flex"].includes(c.display ?? "") && field("Direction", "flex-direction", "flexDirection")}
              {["flex", "inline-flex", "grid", "inline-grid"].includes(c.display ?? "") && field("Gap", "gap", "gap")}
              {field("Padding", "padding", "padding")}</section>
            <section><h3>Appearance</h3>{field("Opacity", "opacity", "opacity")}{field("Radius", "border-radius", "borderRadius")}</section>
            <section><h3>Fills & borders</h3>{field("Fill", "background-color", "backgroundColor")}{field("Border color", "border-color", "borderColor")}{field("Border width", "border-width", "borderWidth")}</section>
            <section><h3>Typography</h3>{field("Color", "color", "color")}{field("Family", "font-family", "fontFamily")}{field("Size", "font-size", "fontSize")}{field("Weight", "font-weight", "fontWeight")}{field("Line height", "line-height", "lineHeight")}{field("Alignment", "text-align", "textAlign")}</section>
            <details><summary>Source</summary><p>{primary ? `${primary.ref.path} · offset ${primary.ref.start}` : "Multiple source elements"}</p><p>Changes are written as inline styles.</p></details>
          </>}
        </aside>
      </div>
      <footer className="vd-status" role="status"><span>{notice}</span><span>{width} × 650 · {Math.round(zoom * 100)}%</span></footer>
    </>}
  </main>;
}
