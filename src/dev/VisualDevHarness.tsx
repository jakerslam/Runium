import { useEffect, useRef, useState } from "react";
import { buildSandboxedSrcDoc, makeProject, type SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { compileSandboxProject } from "../components/Utilities/codePlaygroundCompiler";
import { loadSandboxProjects, saveSandboxProjects } from "../components/Utilities/codePlaygroundStorage";
import { studioProjectRevisionId } from "../runtime/codeStudioRevision";
import { mapVisualHtml, type VisualMap, type VisualRef } from "../runtime/visualDev/html";
import { readVisualObservation, visualBridgeScript, type VisualObservation } from "../runtime/visualDev/bridge";
import { planVisualEdit, type VisualRequest } from "../runtime/visualDev/operations";
import { VisualTransaction } from "../runtime/visualDev/transaction";

const fixtureKey = "runium.dev.visual-fixture";
export default function VisualDevHarness() {
  const [project, setProject] = useState<SandboxProject | null>(null);
  const [srcDoc, setSrcDoc] = useState("");
  const [mode, setMode] = useState(false);
  const [hover, setHover] = useState<VisualObservation | null>(null);
  const [selection, setSelection] = useState<{ ref: VisualRef | null; observation: VisualObservation } | null>(null);
  const [value, setValue] = useState("");
  const [kind, setKind] = useState<"text" | "css" | "duplicate">("text");
  const [shared, setShared] = useState(false);
  const [notice, setNotice] = useState("");
  const [source, setSource] = useState("");
  const [planned, setPlanned] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);
  const state = useRef<{ map: VisualMap; session: string; build: string; revision: string } | null>(null);
  const transaction = useRef(new VisualTransaction());
  const urls = useRef<string[]>([]);
  const fail = (error: unknown) => setNotice(error instanceof Error ? error.message : String(error));
  const read = async () => {
    const id = localStorage.getItem(fixtureKey);
    const found = (await loadSandboxProjects() ?? []).find(p => p.id === id);
    if (!found) throw new Error("Visual fixture is not stored.");
    return found;
  };
  const persist = async (before: SandboxProject, after: SandboxProject) => {
    const all = await loadSandboxProjects() ?? [];
    const found = all.find(p => p.id === before.id);
    if (!found || await studioProjectRevisionId(found) !== await studioProjectRevisionId(before)) throw new Error("Stored project changed; reload the fixture.");
    await saveSandboxProjects(all.map(p => p.id === before.id ? after : p), all);
    setProject(after);
  };
  useEffect(() => {
    if (localStorage.getItem(fixtureKey)) void read().then(setProject).catch(fail);
  }, []);
  useEffect(() => {
    if (!project) return;
    let cancelled = false;
    state.current = null; setHover(null); setSelection(null); setPlanned(""); transaction.current.cancel();
    void (async () => {
      const revision = await studioProjectRevisionId(project);
      const build = crypto.randomUUID(), session = crypto.randomUUID();
      const file = project.files.find(f => f.name === "index.html");
      if (!file) throw new Error("Fixture requires index.html.");
      const map = mapVisualHtml(file.content, { projectId: project.id, fileId: file.id, path: file.name, revision, buildId: build });
      const compiled = await compileSandboxProject(project);
      if (cancelled) return;
      const derived = { ...compiled, files: compiled.files.map(f => f.id === file.id ? { ...f, content: map.instrumented } : f) };
      const result = buildSandboxedSrcDoc(derived, session);
      urls.current.forEach(URL.revokeObjectURL); urls.current = result.blobUrls;
      state.current = { map, session, build, revision };
      setSource(file.content);
      setSrcDoc(result.srcDoc.replace("</body>", visualBridgeScript(session, build) + "</body>"));
    })().catch(fail);
    return () => { cancelled = true; };
  }, [project]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      const s = state.current;
      if (!s) return;
      const result = readVisualObservation(event, frame.current?.contentWindow ?? null, s.session, s.build, s.map, s.revision);
      if (result && event.data.type === "runium-visual-hover") { setHover(result.observation); return; }
      if (result) { setSelection(result); setPlanned(""); transaction.current.cancel(); }
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);
  useEffect(() => () => urls.current.forEach(URL.revokeObjectURL), []);
  const sendMode = (enabled: boolean) => {
    const s = state.current;
    if (s) frame.current?.contentWindow?.postMessage({ type: "runium-visual-mode", session: s.session, buildId: s.build, enabled }, "*");
  };
  const create = async () => {
    const all = await loadSandboxProjects() ?? [];
    const fixture = makeProject("Visual Dev website study", "website");
    await saveSandboxProjects([...all, fixture], all);
    localStorage.setItem(fixtureKey, fixture.id); setProject(fixture);
  };
  const preview = async () => {
    transaction.current.cancel(); setPlanned("");
    const active = state.current;
    if (active) frame.current?.contentWindow?.postMessage({ type: "runium-visual-reset", session: active.session, buildId: active.build }, "*");
    if (!selection?.ref) throw new Error("This element has no supported authored mapping.");
    const request: VisualRequest = kind === "text" ? { kind, value } : kind === "duplicate" ? { kind }
      : { kind, fileId: project!.files.find(f => f.name === "style.css")!.id, selector: "h1", property: "font-size", value, acknowledgeShared: shared };
    const op = await planVisualEdit(await read(), selection.ref, request);
    transaction.current.begin(op);
    const s = state.current;
    if (s) frame.current?.contentWindow?.postMessage({ type: "runium-visual-try", session: s.session, buildId: s.build, key: selection.ref.key, request }, "*");
    setPlanned(JSON.stringify(op, null, 2)); setNotice("Review the source edit before applying.");
  };
  const apply = async () => { await transaction.current.commit(read, persist); setNotice("Saved to the shared project."); setPlanned(""); };
  const reverse = async (direction: "undo" | "redo") => { await transaction.current.reverse(direction, read, persist); setNotice(direction + " saved."); };
  const manual = async () => {
    const before = await read();
    if (!project || await studioProjectRevisionId(before) !== await studioProjectRevisionId(project)) throw new Error("Source changed elsewhere; reload before saving.");
    const file = before.files.find(f => f.name === "index.html")!;
    await persist(before, { ...before, files: before.files.map(f => f.id === file.id ? { ...f, content: source } : f) });
    setNotice("Source saved.");
  };
  const run = (fn: () => Promise<unknown>) => { void fn().catch(fail); };
  return <main style={{ padding: 20, fontFamily: "system-ui", maxWidth: 1100, margin: "auto" }}>
    <h1>Visual Dev · internal harness</h1>
    <button onClick={() => run(create)}>Create disposable website fixture</button>
    {project && <>
      <p><button onClick={() => { setMode(!mode); if (mode) { setHover(null); transaction.current.cancel(); setPlanned(""); } sendMode(!mode); }}>{mode ? "Interaction mode" : "Enable design mode"}</button>{" "}
      <button onClick={() => run(() => reverse("undo"))}>Undo</button>{" "}
      <button onClick={() => run(() => reverse("redo"))}>Redo</button>{" "}
      <a href={`/#/studio/${encodeURIComponent(project.id)}`}>Open in Pro Dev</a></p>
      <div style={{ position: "relative", overflow: "hidden" }}>
      <iframe ref={frame} title="Visual Dev preview" sandbox="allow-scripts" srcDoc={srcDoc} onLoad={() => sendMode(mode)} style={{ display: "block", width: "100%", height: 360, border: 0 }} />
      {mode && [hover, selection?.observation].map((item, i) => item && <div key={i} aria-hidden="true" style={{
        position: "absolute", pointerEvents: "none", boxSizing: "border-box", left: item.rect.x, top: item.rect.y,
        width: item.rect.width, height: item.rect.height, outline: `2px solid ${i ? "#7c3aed" : "#60a5fa"}`,
      }} />)}
      </div>
      <p>{selection ? selection.ref ? `${selection.ref.tag} · ${selection.ref.path}:${selection.ref.start}–${selection.ref.end}` : "Read only: no authored mapping." : "Select an element in design mode."}</p>
      {selection?.ref && <details><summary>Source hierarchy</summary><pre>{JSON.stringify({
        parent: selection.ref.parent && state.current?.map.refs.get(selection.ref.parent)?.tag,
        children: selection.ref.children.map(key => ({ key, tag: state.current?.map.refs.get(key)?.tag }))
      }, null, 2)}</pre></details>}
      {selection && <pre>{JSON.stringify(selection.observation, null, 2)}</pre>}
      <select value={kind} onChange={e => setKind(e.target.value as typeof kind)}><option value="text">Static text</option><option value="css">Shared h1 font size</option><option value="duplicate">Duplicate text element</option></select>{" "}
      <input aria-label="New value" value={value} onChange={e => setValue(e.target.value)} />{" "}
      {kind === "css" && <label><input type="checkbox" checked={shared} onChange={e => setShared(e.target.checked)} /> Apply to all matching headings</label>}
      <button onClick={() => run(preview)}>Plan edit</button>{" "}
      <button disabled={!planned} onClick={() => run(apply)}>Apply and save</button>{" "}
      <button onClick={() => { transaction.current.cancel(); const s = state.current;
        if (s) frame.current?.contentWindow?.postMessage({ type: "runium-visual-reset", session: s.session, buildId: s.build }, "*");
        setPlanned(""); setNotice("Cancelled."); }}>Cancel</button>
      {planned && <pre>{planned}</pre>}
      <details><summary>Manual HTML source</summary><textarea aria-label="HTML source" rows={16} style={{ width: "100%" }} value={source} onChange={e => setSource(e.target.value)} /><button onClick={() => run(manual)}>Save source</button></details>
    </>}
    <p role="status">{notice}</p>
  </main>;
}
