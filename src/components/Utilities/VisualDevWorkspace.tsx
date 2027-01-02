import { planVisualExtractComponent } from "../../runtime/visualDev/extractComponent";
import { canPlaceLayer, planVisualReparent, type LayerPlacement } from "../../runtime/visualDev/reparent";
import { VisualResponsiveEditor } from "./VisualResponsiveEditor";
import { planVisualResponsive, type ResponsiveChange } from "../../runtime/visualDev/responsive";
import { planVisualLayout, type VisualLayoutChange } from "../../runtime/visualDev/layout";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Sparkles, ChevronDown, ChevronRight, Code2, Frame, Hand, Monitor, MousePointer2, Plus, Redo2, Scan, Smartphone, Square, Tablet, Type, Undo2 } from "lucide-react";
import { planVisualCreation, planVisualDocument, visualElements, type Placement, type VisualElement } from "../../runtime/visualDev/creation";
import { planVisualSource } from "../../runtime/visualDev/source";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { buildSandboxedSrcDoc } from "./codePlaygroundHelpers";
import { visualDocuments } from "./visualDocuments";
import { compileSandboxProject } from "./codePlaygroundCompiler";
import { studioConfirm } from "./RuniumDialog";
import { studioProjectRevisionId } from "../../runtime/codeStudioRevision";
import { mapVisualHtml, type VisualMap, type VisualRef } from "../../runtime/visualDev/html";
import { readVisualObservation, readVisualTree, visualBridgeScript, type VisualObservation, type VisualTreeNode } from "../../runtime/visualDev/bridge";
import { planVisualEdit, visualStyleRules, type VisualRequest, type VisualOperation } from "../../runtime/visualDev/operations";
import { visualComputedKey } from "../../runtime/visualDev/properties";
import { VisualTransaction } from "../../runtime/visualDev/transaction";
import { planVisualAlignment, planVisualBatch, planVisualGroup, planVisualPaste, planVisualDimensions } from "../../runtime/visualDev/batch";
import { VisualInspector } from "./VisualInspector";
import { VisualViewportComparison } from "./VisualViewportComparison";
import { VisualComponentBrowser } from "./VisualComponentBrowser";
import { VisualTokenBinding } from "./VisualTokenBinding";
import { VisualTokenBrowser, type TokenChange } from "./VisualTokenBrowser";
import { planVisualTokenValue, planVisualTokenRename, planVisualTokenBinding } from "../../runtime/visualDev/tokens";
import { visualContextExcerpt } from "../../runtime/visualDev/visualContext";
import { formatVisualDistance, measureVisualDistance } from "../../runtime/visualDev/measurements";
import "./visualDevWorkspace.css";

type Props = {
  project: SandboxProject;
  getProject: () => SandboxProject;
  persist: (before: SandboxProject, after: SandboxProject) => Promise<void>;
  openSource: (id: string, offset: number) => void;
  onAgentSelection?: (selection: { projectId: string; fileId: string; label: string; excerpt: string; revision: string; count: number; keys?: string[] } | null) => void;
  onAskVibe?: (id: string, label: string, excerpt: string) => Promise<void>;
  checkpoint: () => Promise<unknown>;
};
type Mapping = { map: VisualMap; session: string; build: string; revision: string };
type Selection = { ref: VisualRef | null; observation: VisualObservation };
type SourceDraft = { ref: VisualRef; original: string; value: string };
const sizes = { Desktop: [1280, 800], Tablet: [768, 1024], Mobile: [390, 844] } as const;
type Viewport = keyof typeof sizes;
const fields = [
  ["color", "Text color"], ["background-color", "Background"], ["font-size", "Font size"],
  ["font-weight", "Font weight"], ["width", "Width"], ["height", "Height"],
  ["margin", "Margin"], ["padding", "Padding"], ["gap", "Gap"],
  ["display", "Display"], ["align-items", "Align items"], ["justify-content", "Justify content"],
  ["border-radius", "Corner radius"], ["font-family", "Font family"], ["line-height", "Line height"],
  ["text-align", "Text alignment"], ["border-width", "Border width"], ["border-color", "Border color"],
  ["border-style", "Border style"], ["flex-direction", "Flex direction"], ["flex-wrap", "Flex wrap"],
  ["align-self", "Align self"], ["grid-template-columns", "Grid columns"], ["grid-template-rows", "Grid rows"],
  ["justify-items", "Justify items"], ["position", "Position"], ["top", "Top"], ["left", "Left"], ["opacity", "Opacity"],
] as const;

function readLayout(id: string): [number, number] {
  try {
    const value = JSON.parse(localStorage.getItem("runium:visual-layout:" + id) || "null");
    if (Array.isArray(value) && value.length === 2 && value.every(n => Number.isFinite(n) && n >= 160 && n <= 360)) return value as [number, number];
  } catch { /* Use the default panel sizes. */ }
  return [220, 250];
}
function readSourceDraft(id: string): SourceDraft | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem("runium:visual-source-draft:" + id) || "null") as SourceDraft | null;
    if (draft?.ref?.projectId === id && typeof draft.ref.fileId === "string" && typeof draft.ref.key === "string" &&
      typeof draft.original === "string" && typeof draft.value === "string" &&
      draft.original.length <= 20000 && draft.value.length <= 20000) return draft;
  } catch { /* Draft recovery is optional when session storage is unavailable. */ }
  return null;
}

export default function VisualDevWorkspace({ project, getProject, persist, openSource, onAskVibe, onAgentSelection, checkpoint }: Props) {
  const pages = useMemo(() => visualDocuments(project), [project.files, project.entryFile, project.previewDocument]);
  const [chosenPage, setChosenPage] = useState<{ projectId: string; id: string } | null>(null);
  const pageId = chosenPage?.projectId === project.id && pages.some(f => f.id === chosenPage.id)
    ? chosenPage.id : pages[0]?.id ?? "";
  const pageStates = useRef(new Map<string, { viewport: Viewport; zoom: string; customSize: [number, number]; customViewport: boolean; expanded: Set<string>; left: number; top: number; selection?: { fileId: string; start: number; tag: string } }>());
  const restorePage = useRef<ReturnType<typeof pageStates.current.get>>(undefined);
  const setPageId = (id: string) => {
    if (id === pageId) return;
    const ref = selection?.ref;
    pageStates.current.set(pageId, { viewport, zoom, customSize, customViewport, expanded: new Set(expanded),
      left: canvas.current?.scrollLeft ?? 0, top: canvas.current?.scrollTop ?? 0,
      selection: ref ? { fileId: ref.fileId, start: ref.start, tag: ref.tag } : undefined });
    const saved = pageStates.current.get(id);
    restorePage.current = saved;
    setViewport(saved?.viewport ?? "Desktop"); setZoom(saved?.zoom ?? "fit");
    setCustomSize(saved?.customSize ?? [1024, 768]); setCustomViewport(saved?.customViewport ?? false);
    setChosenPage({ projectId: project.id, id });
  };
  const page = pages.find(f => f.id === pageId);
  useEffect(() => { setChosenPage(null); }, [project.id, project.previewDocument]);
  const [mapping, setMapping] = useState<Mapping | null>(null);
  const [srcDoc, setSrcDoc] = useState("");
  const [selections, setSelections] = useState<Selection[]>([]);
  const selection = selections.at(-1) ?? null;
  const [guides, setGuides] = useState<{ axis: "x" | "y"; at: number }[]>([]);
  const [hover, setHover] = useState<VisualObservation | null>(null);
  const [mode, setMode] = useState<"select" | "pan" | "interact">("select");
  const [outlines, setOutlines] = useState(false);
  const [viewport, setViewport] = useState<Viewport>("Desktop");
  const [comparing, setComparing] = useState(false);
  const [zoom, setZoom] = useState("fit");
  const [customSize, setCustomSize] = useState<[number, number]>([1024, 768]);
  const [customViewport, setCustomViewport] = useState(false);
  const [available, setAvailable] = useState(700);
  const [layout, setLayout] = useState<[number, number]>(() => readLayout(project.id));
  const [collapsed, setCollapsed] = useState<[boolean, boolean]>(() => [window.innerWidth < 1100, window.innerWidth < 1100]);
  const desktopPanels = useRef<[boolean, boolean]>([false, false]);
  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 1099px)");
    const change = () => setCollapsed(previous => {
      if (narrow.matches) { desktopPanels.current = previous; return [true, true]; }
      return desktopPanels.current;
    });
    narrow.addEventListener("change", change);
    return () => narrow.removeEventListener("change", change);
  }, []);
  const layerLines = useMemo(() => {
    const lines = new Map<string, number>();
    if (!mapping) return lines;
    const refs = [...mapping.map.refs.values()].sort((a, b) => a.start - b.start);
    const content = project.files.find(f => f.id === refs[0]?.fileId)?.content ?? "";
    let cursor = 0, line = 1;
    for (const ref of refs) {
      while (cursor < ref.start) { if (content[cursor] === "\n") line++; cursor++; }
      lines.set(ref.key, line);
    }
    return lines;
  }, [mapping, project.files]);
  const [renderedTree, setRenderedTree] = useState<VisualTreeNode[]>([]);
  const [layerSearch, setLayerSearch] = useState("");
  const [componentName, setComponentName] = useState("");
  const [moveChoice, setMoveChoice] = useState<{ from: string; target: string } | null>(null);
  const [dropTarget, setDropTarget] = useState("");
  const [dropPlacement, setDropPlacement] = useState<LayerPlacement>("inside");
  const draggedLayer = useRef<string | null>(null);
  const layersPanel = useRef<HTMLDivElement>(null);
  const layerIndex = useMemo(() => {
    const children = new Map<string | null, VisualTreeNode[]>();
    const byId = new Map(renderedTree.map(node => [node.id, node]));
    const visible = new Set<string>();
    for (const node of renderedTree) {
      children.set(node.parent, [...children.get(node.parent) ?? [], node]);
      if (layerSearch && (node.tag + " " + node.label).toLowerCase().includes(layerSearch.toLowerCase().trim())) {
        let current: VisualTreeNode | undefined = node;
        while (current && !visible.has(current.id)) {
          visible.add(current.id); current = current.parent ? byId.get(current.parent) : undefined;
        }
      }
    }
    return { children, visible };
  }, [renderedTree, layerSearch]);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [property, setProperty] = useState<string>("font-size");
  const [value, setValue] = useState("");
  const [kind, setKind] = useState<"inline" | "text" | "attribute" | "css">("inline");
  const [ruleIndex, setRuleIndex] = useState(0);
  const [sharedRule, setSharedRule] = useState(false);
  const rules = useMemo(() => selection?.ref ? visualStyleRules(project, selection.ref) : [], [project, selection?.ref]);
  useEffect(() => {
    const ref = selection?.ref;
    if (!onAgentSelection) return;
    if (!ref || ref.projectId !== project.id) { onAgentSelection(null); return; }
    try {
      const refs = selections.flatMap(s => s.ref && s.ref.fileId === ref.fileId && !s.ref.syntax ? [s.ref] : []);
      const keys = refs.length === selections.length && refs.length <= 20 ? refs.map(r => r.key) : undefined;
      onAgentSelection({ projectId: project.id, fileId: ref.fileId, label: keys && keys.length > 1 ? keys.length + " elements · " + ref.path : ref.tag + " · " + ref.path,
        excerpt: keys ? JSON.stringify(refs.map(r => ({ elementId: r.key, tag: r.tag, parent: r.parent ?? null,
          styles: (r.attributeValues.style ?? "").slice(0, 500),
          text: r.text ? (project.files.find(f => f.id === r.fileId)?.content.slice(r.text.start, r.text.end) ?? "").slice(0, 200) : null,
          path: r.path, ownership: "HTML source" }))) : visualContextExcerpt(project, ref, rules),
        revision: ref.revision, count: selections.length, keys });
    } catch {
      onAgentSelection(null);
    }
    return () => onAgentSelection(null);
  }, [onAgentSelection, selection?.ref, project, rules, selections]);
  const [attribute, setAttribute] = useState<"title" | "aria-label" | "class">("title");
  const [insertTag, setInsertTag] = useState<"p" | "h2" | "section" | "button" | "rectangle" | "ellipse">("p");
  const [shape, setShape] = useState<Extract<VisualRequest, { kind: "shape" }>["shape"]>("rectangle");
  const [insertText, setInsertText] = useState("");
  const [notice, setNotice] = useState("");
  const [sourceDraft, setSourceDraft] = useState<SourceDraft | null>(() => readSourceDraft(project.id));
  useEffect(() => {
    try {
      const key = "runium:visual-source-draft:" + project.id;
      if (sourceDraft) sessionStorage.setItem(key, JSON.stringify(sourceDraft));
      else sessionStorage.removeItem(key);
    } catch { if (sourceDraft) setNotice("Source draft is in memory only; session storage is unavailable."); }
  }, [project.id, sourceDraft]);
  const [insertOpen, setInsertOpen] = useState(false);
  const [element, setElement] = useState<VisualElement>("heading");
  const [placement, setPlacement] = useState<Placement>("root");
  useEffect(() => {
    if (!selection?.ref) setPlacement("root");
  }, [selection?.ref]);
  const [elementUrl, setElementUrl] = useState("");
  const [placementBox, setPlacementBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [canvasStatus, setCanvasStatus] = useState<"preparing" | "compiling" | "rendering" | "ready" | "failed">("preparing");
  const [previewError, setPreviewError] = useState("");
  const [diagnosticSource, setDiagnosticSource] = useState<{ id: string; offset: number } | null>(null);
  const [mappingWarning, setMappingWarning] = useState("");
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [planned, setPlanned] = useState(false);
  const [operation, setOperation] = useState<VisualOperation | null>(null);
  const actionRunning = useRef(false);
  const armedCreation = useRef<{ element: VisualElement; text: string; url: string } | null>(null);
  const [placingTool, setPlacingTool] = useState<VisualElement | null>(null);
  const [placementReady, setPlacementReady] = useState(false);
  const clipboard = useRef<VisualRef | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const transaction = useRef(new VisualTransaction());
  const mapRef = useRef<Mapping | null>(null);
  const pageRef = useRef(page);
  pageRef.current = page;
  const modeRef = useRef(mode);
  const resizeElement = useRef<{ axis: "width" | "height"; start: number; size: number; value: number } | null>(null);
  const cornerDrag = useRef<{ x: number; y: number; width: number; height: number; nextWidth: number; nextHeight: number } | null>(null);
  const pan = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const urls = useRef<string[]>([]);
  const fail = (error: unknown) => setNotice(error instanceof Error ? error.message : String(error));
  const send = (type: string, extra: Record<string, unknown> = {}) => {
    const m = mapRef.current;
    if (m) frame.current?.contentWindow?.postMessage({ type, session: m.session, buildId: m.build, ...extra }, "*");
  };

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setAvailable(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    mapRef.current = null;
    armedCreation.current = null; setPlacingTool(null); setPlacementBox(null);
    setMapping(null); setRenderedTree([]); setSrcDoc(""); setSelections([]); setHover(null); setPlanned(false);
    setCanvasStatus("preparing"); setPreviewError(""); setMappingWarning(""); setDiagnosticSource(null);
    transaction.current.cancel();
    if (!page) { setSrcDoc(""); return; }
    void (async () => {
      const revision = await studioProjectRevisionId(project);
      const build = crypto.randomUUID(), session = crypto.randomUUID();
      let map: VisualMap;
      try {
        map = mapVisualHtml(page.content, { projectId: project.id, fileId: page.id, path: page.name, revision, buildId: build });
      } catch (error) {
        map = { source: page.content, instrumented: page.content, refs: new Map() };
        setMappingWarning(error instanceof Error ? error.message : String(error));
      }
      const virtualPage = page.id === "__runium_visual_document__";
      if (virtualPage) { map.refs.clear(); map.instrumented = page.content; }
      const jsxKeys: string[] = [];
      let documentSource = map.instrumented;
      const replacements = new Map<string, string>([[page.id, documentSource]]);
      const jsxFiles = project.files.filter(f => /\.[jt]sx$/i.test(f.name) && !f.unloaded && !f.content.startsWith("data:")).slice(0, 100);
      const mapVisualJsx = jsxFiles.length ? (await import("../../runtime/visualDev/jsx")).mapVisualJsx : null;
      let nextKey = 10000000;
      for (const file of jsxFiles) {
        if (!mapVisualJsx || nextKey >= 10020000) break;
        try {
          const jsx = mapVisualJsx(file.content, file.name, file.id, { projectId: project.id, revision, buildId: build }, nextKey);
          if (nextKey + jsx.entries.size > 99999999) break;
          for (const [key, entry] of jsx.entries) { map.refs.set(key, entry.ref); jsxKeys.push(key); }
          nextKey += jsx.entries.size;
          replacements.set(file.id, jsx.instrumented);
        } catch { /* Unsupported syntax remains read only in the runtime tree. */ }
      }
      const svgPage = /\.svg$/i.test(page.name);
      const svgDocument = { id: "__runium_svg_document__", name: "__runium_svg_preview__.html", lang: "html" as const,
        content: "<!doctype html><html><head></head><body>" + map.instrumented.replace(/<\?xml[^>]*\?>/i, "") + "</body></html>" };
      const instrumentedProject = { ...project, previewDocument: svgPage ? svgDocument.name : page.name, files: [
        ...project.files.map(f => replacements.has(f.id) && !svgPage ? { ...f, content: replacements.get(f.id)! } : f),
        ...(virtualPage ? [page] : []), ...(svgPage ? [svgDocument] : []),
      ] };
      setCanvasStatus("compiling");
      const derived = await compileSandboxProject(instrumentedProject, undefined, controller.signal);
      if (cancelled) return;
      const result = buildSandboxedSrcDoc(derived, session);
      urls.current.forEach(URL.revokeObjectURL); urls.current = result.blobUrls;
      const next = { map, session, build, revision };
      mapRef.current = next; setMapping(next); setExpanded(new Set(restorePage.current?.expanded ?? []));
      setCanvasStatus("rendering");
      setSrcDoc(result.srcDoc.replace("<head>", "<head>" + visualBridgeScript(session, build, jsxKeys)));
    })().catch(error => {
      if (!cancelled) {
        const message = error instanceof Error ? error.message : String(error);
        const file = project.files.find(f => message.includes(f.name)) ?? project.files.find(f => f.id === page.id);
        if (file) setDiagnosticSource({ id: file.id, offset: 0 });
        setCanvasStatus("failed"); setPreviewError(message);
      }
    });
    return () => { cancelled = true; controller.abort(); };
  }, [project, page, retry]);
  useEffect(() => () => { urls.current.forEach(URL.revokeObjectURL); }, []);
  useEffect(() => {
    if (canvasStatus !== "rendering") return;
    const timer = window.setTimeout(() => {
      setPreviewError("The preview did not initialize. Retry or inspect the document source.");
      setCanvasStatus("failed");
    }, 15000);
    return () => window.clearTimeout(timer);
  }, [canvasStatus, retry]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      const m = mapRef.current;
      if (m && event.source === frame.current?.contentWindow && event.data?.type === "runium-visual-place-ready" &&
        event.data.session === m.session && event.data.buildId === m.build) {
        setPlacementReady(event.data.enabled === true && Boolean(armedCreation.current)); return;
      }
      if (!m || actionRunning.current) return;
      if (event.source === frame.current?.contentWindow && event.data?.session === m.session && event.data.buildId === m.build) {
        if (event.data.type === "runium-visual-placement-box") {
          const b = event.data.box;
          if (armedCreation.current && b && ["x", "y", "width", "height"].every(k => Number.isFinite(b[k]) && Math.abs(b[k]) <= 10000))
            setPlacementBox({ x: b.x, y: b.y, width: b.width, height: b.height });
          return;
        }
        if (event.data.type === "runium-visual-placement") {
          const draft = armedCreation.current;
          armedCreation.current = null; setPlacingTool(null); setPlacementBox(null);
          const ref = typeof event.data.key === "string" ? m.map.refs.get(event.data.key) : null;
          const currentPage = pageRef.current;
          const root = event.data.key === null && !!currentPage && /\.html?$/i.test(currentPage.name) && currentPage.id !== "__runium_visual_document__";
          if (!draft || (!ref && !root) || ref?.syntax === "svg") { setNotice("Choose an authored HTML or JSX element."); return; }
          const size = event.data.size;
          const sized = ["container", "section", "stack", "grid", "rectangle", "ellipse", "line", "card"].includes(draft.element) &&
            size && Number.isFinite(size.width) && Number.isFinite(size.height) ? { width: size.width, height: size.height } : undefined;
          run(async () => {
            const inside = !!ref && ["div", "main", "section", "article", "aside", "header", "footer", "nav"].includes(ref.tag) && ref.endTagStart !== undefined;
            const op = await planVisualCreation(getProject(), ref?.fileId ?? currentPage!.id, ref ?? null, root ? "root" : inside ? "inside" : "after", draft.element, draft.text, draft.url, sized);
            if (!await studioConfirm(op.impact + ". Save this source change?", "Insert element")) return;
            await checkpoint(); transaction.current.begin(op); await transaction.current.commit(async () => getProject(), persist);
            setNotice("Element saved.");
          });
          return;
        }
      }
      if (event.source === frame.current?.contentWindow && event.data?.source === "lycium-playground" &&
        event.data.token === m.session && event.data.exception === true && typeof event.data.text === "string") {
        let name = typeof event.data.fileName === "string" ? event.data.fileName : "";
        try { name = decodeURIComponent(name); } catch { /* Ignore malformed locations. */ }
        const file = getProject().files.find(f => name.includes(f.name) || name.includes(encodeURIComponent(f.name)));
        if (file) {
          const line = Number.isSafeInteger(event.data.line) ? Math.max(1, event.data.line as number) : 1;
          const offset = file.content.split("\n").slice(0, line - 1).reduce((n, s) => n + s.length + 1, 0);
          setDiagnosticSource({ id: file.id, offset });
        }
        setPreviewError(event.data.text.slice(0, 2000)); setCanvasStatus("failed"); return;
      }
      if (event.source === frame.current?.contentWindow && event.data?.type === "runium-visual-text" &&
        event.data.session === m.session && event.data.buildId === m.build &&
        typeof event.data.key === "string" && typeof event.data.value === "string" && event.data.value.length <= 10000) {
        const ref = m.map.refs.get(event.data.key);
        const value = event.data.value as string;
        if (ref?.text) run(async () => {
          const request: VisualRequest = { kind: "text", value };
          const op = await planVisualEdit(getProject(), ref, request);
          transaction.current.begin(op); setOperation(op); setPlanned(true);
          send("runium-visual-try", { key: ref.key, request });
          setNotice("Text preview ready. Apply to save the source change.");
        });
        return;
      }
      if (event.source === frame.current?.contentWindow && event.data?.type === "runium-visual-shortcut" &&
        event.data.session === m.session && event.data.buildId === m.build &&
        ["Delete", "Backspace", "d", "D", "ArrowUp", "ArrowDown", "Escape", "c", "C", "v", "V"].includes(event.data.key)) {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: event.data.key, metaKey: event.data.metaKey === true,
          ctrlKey: event.data.ctrlKey === true, altKey: event.data.altKey === true, cancelable: true }));
        return;
      }
      if (event.source === frame.current?.contentWindow && event.data?.type === "runium-visual-guides" &&
        event.data.session === m.session && event.data.buildId === m.build) {
        const list = event.data.guides;
        if (Array.isArray(list) && list.length <= 2) setGuides(list.filter(g => g && ["x", "y"].includes(g.axis) && Number.isFinite(g.at) && Math.abs(g.at) < 100000));
        return;
      }
      if (event.source === frame.current?.contentWindow && event.data?.type === "runium-visual-drag" &&
        event.data.session === m.session && event.data.buildId === m.build) {
        const { key, dx, dy, target } = event.data;
        const ref = typeof key === "string" ? m.map.refs.get(key) : undefined;
        if (!ref || !Number.isFinite(dx) || !Number.isFinite(dy) || Math.abs(dx) > 10000 || Math.abs(dy) > 10000) return;
        window.dispatchEvent(new CustomEvent("runium-visual-host-drag", { detail: { key, dx, dy, target } }));
        return;
      }
      const tree = readVisualTree(event, frame.current?.contentWindow ?? null, m.session, m.build);
      if (tree) { setRenderedTree(tree); setCanvasStatus(old => old === "failed" ? old : "ready"); return; }
      const result = readVisualObservation(event, frame.current?.contentWindow ?? null, m.session, m.build, m.map, m.revision);
      if (!result) return;
      if (event.data.type === "runium-visual-hover") { setHover(result.observation); return; }
      if (event.data.type === "runium-visual-geometry") {
        setSelections(old => old.map(item => item.observation.instanceId === result.observation.instanceId ? result : item));
        return;
      }
      setSelections(old => {
        if (!event.data.extend) return [result];
        const exists = old.some(item => item.observation.instanceId === result.observation.instanceId);
        return exists ? old.filter(item => item.observation.instanceId !== result.observation.instanceId) : [...old, result].slice(-50);
      });
      setHover(null);
      setPlanned(false);
      transaction.current.cancel(); setNotice("");
      setKind("inline"); setProperty("font-size");
      setValue(result.observation.computed.fontSize ?? "");
      if (result.ref) {
        setExpanded(old => {
          const next = new Set(old);
          let parent = result.ref?.parent;
          while (parent) { next.add(parent); parent = m.map.refs.get(parent)?.parent; }
          return next;
        });
      }
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);
  useEffect(() => {
    modeRef.current = mode;
    send("runium-visual-mode", { enabled: mode === "select" });
    send("runium-visual-outlines", { enabled: outlines && mode === "select" });
    setHover(null);
    if (mode !== "select") { transaction.current.cancel(); setPlanned(false); send("runium-visual-reset"); }
  }, [mode, mapping, outlines]);

  const request = (): VisualRequest => kind === "text" ? { kind, value } : kind === "attribute"
    ? { kind, name: attribute, value: value || null } : kind === "css" && rules[ruleIndex]
      ? { kind, fileId: rules[ruleIndex]!.fileId, selector: rules[ruleIndex]!.selector, property: rules[ruleIndex]!.property, value, acknowledgeShared: sharedRule, media: rules[ruleIndex]!.media }
      : { kind: "inline", property, value };
  const preview = async () => {
    if (!selection?.ref) throw new Error("Select an authored element first.");
    send("runium-visual-reset");
    const nextRequest = request();
    const op = selections.length > 1
      ? await planVisualBatch(getProject(), selections.map(s => {
          if (!s.ref) throw new Error("Read only elements cannot be edited.");
          return s.ref;
        }), nextRequest)
      : await planVisualEdit(getProject(), selection.ref, nextRequest);
    transaction.current.begin(op); setOperation(op); setPlanned(true);
    send("runium-visual-try", { key: selection.ref.key, request: nextRequest, instanceIds: selections.map(s => s.observation.instanceId) });
    setNotice(selection.ref.syntax === "jsx" ? "Preview ready. Saving changes the JSX definition and all its instances." : "Preview ready. Apply to save the source change.");
  };
  const previewInspector = (nextRequest: VisualRequest) => run(async () => {
    if (!selection?.ref) throw new Error("Select an authored element first.");
    const op = selections.length > 1
      ? await planVisualBatch(getProject(), selections.map(s => {
          if (!s.ref) throw new Error("Read only elements cannot be edited.");
          return s.ref;
        }), nextRequest)
      : await planVisualEdit(getProject(), selection.ref, nextRequest);
    send("runium-visual-reset");
    transaction.current.begin(op); setOperation(op); setKind(nextRequest.kind === "text" ? "text" : "inline");
    if (nextRequest.kind === "inline") { setProperty(nextRequest.property); setValue(nextRequest.value); }
    else if (nextRequest.kind === "text") setValue(nextRequest.value);
    setPlanned(true);
    send("runium-visual-try", { key: selection.ref.key, request: nextRequest, instanceIds: selections.map(s => s.observation.instanceId) });
    setNotice(selection.ref.syntax === "jsx" ? "Preview ready. Saving changes the JSX definition and all its instances." : "Preview ready. Apply to save the source change.");
  });
  const previewLayout = (changes: VisualLayoutChange[]) => run(async () => {
    if (!selection?.ref) throw new Error("Select an authored element first.");
    const refs = selections.map(s => {
      if (!s.ref) throw new Error("Read only elements cannot be edited.");
      return s.ref;
    });
    const op = await planVisualLayout(getProject(), refs, changes);
    send("runium-visual-reset");
    transaction.current.begin(op); setOperation(op); setKind("inline");
    setProperty(changes[0]!.property); setValue(changes[0]!.value); setPlanned(true);
    send("runium-visual-try", { key: selection.ref.key, request: { kind: "layout", changes }, instanceIds: selections.map(s => s.observation.instanceId) });
    setNotice("Layout preview ready. Apply to save the source change.");
  });
  const previewResponsive = (change: ResponsiveChange) => run(async () => {
    if (!selection?.ref || selections.length !== 1) throw new Error("Select one authored HTML element.");
    const op = await planVisualResponsive(getProject(), selection.ref, change);
    send("runium-visual-reset");
    transaction.current.begin(op); setOperation(op); setKind("css");
    setProperty(change.property); setValue(change.value); setPlanned(true);
    send("runium-visual-try", { key: selection.ref.key, request: { kind: "css", property: change.property, value: change.value }, instanceIds: [selection.observation.instanceId] });
    setNotice("Breakpoint edit previewed on the selected element. Apply to save the shared rule.");
  });
  const save = async () => {
    if (!operation) throw new Error("No source change is ready.");
    const summary = operation.edits.map(edit => {
      const file = project.files.find(file => file.id === edit.fileId);
      const line = file ? file.content.slice(0, edit.start).split("\n").length : 0;
      return (file?.name ?? edit.fileId) + ":" + line + "\nBefore: " + edit.expected + "\nAfter: " + edit.replacement;
    }).join("\n\n");
    const simple = selections.length === 1 && !selection?.ref?.syntax &&
      ["Visual inline edit", "Visual text edit", "Visual attribute edit", "Visual layout edit"].includes(operation.description);
    if (!simple && !await studioConfirm(operation.impact + "\n\n" + summary, "Apply source edit")) return;
    await checkpoint();
    await transaction.current.commit(async () => getProject(), persist);
    setPlanned(false); setNotice("Source change saved.");
  };
  const changeToken = async (change: TokenChange): Promise<boolean> => {
    if (planned) throw new Error("Apply or cancel the current preview first.");
    const current = getProject(), revision = change.revision;
    const op = change.kind === "rename"
      ? await planVisualTokenRename(current, revision, change.name, change.value, true)
      : await planVisualTokenValue(current, revision, change.name, change.value, true);
    await checkpoint();
    transaction.current.begin(op);
    await transaction.current.commit(async () => getProject(), persist);
    setNotice("Token change saved.");
    return true;
  };
  const reverse = async (direction: "undo" | "redo") => {
    await transaction.current.reverse(direction, async () => getProject(), persist);
    setNotice(direction === "undo" ? "Undo saved." : "Redo saved.");
  };
  const structure = async (operation: VisualRequest) => {
    if (!selection?.ref) throw new Error("Select an authored element first.");
    const op = await planVisualEdit(getProject(), selection.ref, operation);
    const change = op.edits[0]!;
    if (!await studioConfirm(op.impact + ". Save this source change?\n\nBefore: " + change.expected + "\nAfter: " + change.replacement, "Apply source change")) return;
    await checkpoint();
    transaction.current.begin(op);
    await transaction.current.commit(async () => getProject(), persist);
    setPlanned(false); setNotice("Source change saved.");
  };
  const create = async (document = false) => {
    const current = getProject();
    if (!document && !page) throw new Error("Choose an HTML document first.");
    const targetFile = placement === "root" ? page?.id ?? "" : selection?.ref?.fileId ?? page?.id ?? "";
    const op = document ? await planVisualDocument(current)
      : await planVisualCreation(current, targetFile, selection?.ref ?? null, placement, element, insertText, elementUrl);
    if (!await studioConfirm(op.impact + ". Save this source change?", document ? "Create document" : "Insert element")) return;
    await checkpoint();
    transaction.current.begin(op);
    await transaction.current.commit(async () => getProject(), persist);
    setInsertOpen(false); setInsertText(""); setElementUrl(""); setNotice(document ? "Document created." : "Element saved.");
    if (op.createDocument) setPageId(op.createDocument.id);
  };
  const openInlineSource = async () => {
    const ref = selection?.ref;
    if (!ref) return;
    if (sourceDraft && sourceDraft.value !== sourceDraft.original &&
      !await studioConfirm("Replace the unsaved source draft?", "Replace draft")) return;
    const file = getProject().files.find(f => f.id === ref.fileId);
    if (!file || ref.end - ref.start > 20000) throw new Error("Open this source in Pro Dev.");
    const original = file.content.slice(ref.start, ref.end);
    setSourceDraft({ ref, original, value: original });
  };
  const saveInlineSource = async () => {
    if (!sourceDraft || sourceDraft.value === sourceDraft.original) return;
    const op = await planVisualSource(getProject(), sourceDraft.ref, sourceDraft.value);
    if (!await studioConfirm(op.impact + ". Save this source fragment?\n\nBefore: " +
      sourceDraft.original.slice(0, 1000) + "\nAfter: " + sourceDraft.value.slice(0, 1000), "Save source fragment")) return;
    await checkpoint(); transaction.current.begin(op);
    await transaction.current.commit(async () => getProject(), persist);
    setSourceDraft(null); setNotice("Source change saved.");
  };
  const changeKind = (next: typeof kind) => {
    cancel(); setKind(next);
    if (next === "text" && selection?.ref?.text) {
      const range = selection.ref.text;
      const raw = project.files.find(f => f.id === selection.ref?.fileId)?.content.slice(range.start, range.end) ?? "";
      setValue(new DOMParser().parseFromString(raw, "text/html").body.textContent ?? "");
    } else if (next === "css") { setRuleIndex(0); setSharedRule(false); setValue(rules[0]?.value ?? ""); }
    else if (next === "attribute") setValue(selection?.ref?.attributeValues[attribute] ?? "");
    else setValue(selection?.observation.computed[visualComputedKey(property)] ?? "");
  };
  const run = (fn: () => Promise<void>) => {
    if (actionRunning.current) return;
    actionRunning.current = true; setBusy(true);
    void fn().catch(fail).finally(() => { actionRunning.current = false; setBusy(false); });
  };
  const cancel = () => { transaction.current.cancel(); send("runium-visual-reset"); setPlanned(false); setNotice("Preview cancelled."); };
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !actionRunning.current) {
        if (armedCreation.current) {
          armedCreation.current = null; setPlacingTool(null); setPlacementBox(null); send("runium-visual-place", { enabled: false });
          setNotice("Placement cancelled."); return;
        }
        if (event.target instanceof HTMLElement && event.target.matches("input, textarea, select")) return;
        setSelections([]);
        send("runium-visual-clear");
        transaction.current.cancel(); send("runium-visual-reset"); setPlanned(false); setNotice("Preview cancelled.");
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (!selection?.ref || !renderedTree.length) return;
    const node = renderedTree.find(item => item.key === selection.ref?.key);
    if (!node) return;
    setExpanded(old => {
      const next = new Set(old);
      let parent = node.parent;
      while (parent) { next.add("node:" + parent); parent = renderedTree.find(item => item.id === parent)?.parent ?? null; }
      return next;
    });
  }, [selection?.ref?.key, renderedTree]);
  useEffect(() => {
    const id = selection?.observation.instanceId;
    if (!id) return;
    layersPanel.current?.querySelector<HTMLElement>('[data-visual-layer-id="' + id + '"]')?.scrollIntoView({ block: "nearest" });
  }, [selection?.observation.instanceId, expanded]);
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "a" && mode === "select" &&
        !(event.target instanceof HTMLElement && event.target.matches("input, textarea, select, [contenteditable]"))) {
        event.preventDefault(); send("runium-visual-select-all"); return;
      }
      if (!selection?.ref || busy || (event.target instanceof HTMLElement && (event.target.matches("input, textarea, select") || event.target.isContentEditable))) return;
      if ((event.metaKey || event.ctrlKey) && ["c", "v"].includes(event.key.toLowerCase())) {
        if (event.key.toLowerCase() === "c") { event.preventDefault(); clipboard.current = selection.ref; setNotice("Element copied within Visual Dev."); }
        else if (clipboard.current) {
          event.preventDefault(); const copied = clipboard.current, target = selection.ref;
          run(async () => {
            const op = await planVisualPaste(getProject(), copied, target);
            if (!await studioConfirm(op.impact, "Paste element")) return;
            await checkpoint(); transaction.current.begin(op); await transaction.current.commit(async () => getProject(), persist);
            setNotice("Paste saved.");
          });
        }
        return;
      }
      let action: VisualRequest | null = null;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "d") action = { kind: "duplicate" };
      else if (event.key === "Delete" || event.key === "Backspace") action = { kind: "delete" };
      else if (event.altKey && event.key === "ArrowUp") action = { kind: "move", direction: "up" };
      else if (event.altKey && event.key === "ArrowDown") action = { kind: "move", direction: "down" };
      if (action) { event.preventDefault(); const operation = action; run(() => structure(operation)); }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });
  useEffect(() => {
    const drag = (event: Event) => {
      const { key, dx, dy, target } = (event as CustomEvent<{ key: string; dx: number; dy: number; target: string | null }>).detail;
      if (!selection?.ref || selection.ref.key !== key || selections.length !== 1) return;
      const ref = selection.ref, style = selection.observation.computed;
      if (["absolute", "fixed", "relative"].includes(style.position ?? "") && (!style.translate || style.translate === "none")) {
        run(async () => {
          const value = Math.round(dx) + "px " + Math.round(dy) + "px";
          const op = await planVisualEdit(getProject(), ref, { kind: "inline", property: "translate", value });
          transaction.current.begin(op); setOperation(op); setKind("inline"); setProperty("translate"); setValue(value);
          send("runium-visual-try", { key, request: { kind: "inline", property: "translate", value } });
          setPlanned(true); setNotice("Movement ready. Apply to save.");
        });
      } else {
        const other = target ? mapRef.current?.map.refs.get(target) : undefined;
        if (!other || other.parent !== ref.parent || other.key === ref.key) {
          setNotice("Flow elements can only move between adjacent authored siblings."); return;
        }
        const siblings = [...(mapRef.current?.map.refs.values() ?? [])].filter(r => r.parent === ref.parent && r.fileId === ref.fileId).sort((a,b) => a.start-b.start);
        const distance = siblings.findIndex(r => r.key === other.key) - siblings.findIndex(r => r.key === ref.key);
        if (Math.abs(distance) !== 1) { setNotice("Choose an adjacent sibling to reorder."); return; }
        run(() => structure({ kind: "move", direction: distance < 0 ? "up" : "down" }));
      }
    };
    window.addEventListener("runium-visual-host-drag", drag);
    return () => window.removeEventListener("runium-visual-host-drag", drag);
  });
  const armTool = (tool: VisualElement, text = "", url = "") => {
    changeMode("select");
    armedCreation.current = { element: tool, text, url };
    setPlacementReady(false);
    setPlacingTool(tool); setInsertOpen(false);
    send("runium-visual-mode", { enabled: true });
    send("runium-visual-place", { enabled: true });
    setNotice("Click to place, or drag to size a container or shape. Escape cancels.");
  };
  const changeMode = (next: typeof mode) => {
    if (armedCreation.current) {
      armedCreation.current = null; setPlacingTool(null); setPlacementBox(null); send("runium-visual-place", { enabled: false });
    }
    if (next !== mode) { cancel(); setMode(next); }
  };
  const changeLayout = (side: 0 | 1, width: number) => {
    setLayout(old => {
      const next: [number, number] = [...old]; next[side] = Math.round(Math.min(360, Math.max(160, width)));
      try { localStorage.setItem("runium:visual-layout:" + project.id, JSON.stringify(next)); } catch { /* Optional layout preference. */ }
      return next;
    });
  };
  const resize = (event: ReactPointerEvent<HTMLDivElement>, side: 0 | 1) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const start = event.clientX, initial = layout[side];
    const target = event.currentTarget;
    const move = (e: PointerEvent) => changeLayout(side, initial + (e.clientX - start) * (side === 0 ? 1 : -1));
    const end = () => { target.removeEventListener("pointermove", move); target.removeEventListener("pointerup", end); target.removeEventListener("pointercancel", end); };
    target.addEventListener("pointermove", move); target.addEventListener("pointerup", end); target.addEventListener("pointercancel", end);
  };
  const separator = (side: 0 | 1) => <div className="vd-separator" role="separator" aria-label={side ? "Resize Properties" : "Resize Layers"} aria-orientation="vertical" aria-valuenow={layout[side]} aria-valuemin={160} aria-valuemax={360} tabIndex={0}
    onPointerDown={e => resize(e, side)} onKeyDown={e => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); changeLayout(side, layout[side] + (e.key === "ArrowRight" ? 16 : -16) * (side === 0 ? 1 : -1)); } }} />;
  const tree = (ref: VisualRef, depth: number): React.ReactNode => <div key={ref.key}>
    <div className={"vd-tree-row " + (selections.some(s => s.ref?.key === ref.key) ? "selected" : "")} style={{ paddingLeft: 8 + depth * 14 }}>
      <button type="button" className="vd-tree-toggle" aria-label={(expanded.has(ref.key) ? "Collapse " : "Expand ") + ref.tag} disabled={!ref.children.length} onClick={() => setExpanded(old => { const next = new Set(old); if (next.has(ref.key)) next.delete(ref.key); else next.add(ref.key); return next; })}>
        {ref.children.length ? expanded.has(ref.key) ? <ChevronDown size={14} /> : <ChevronRight size={14} /> : null}
      </button>
      <button type="button" className="vd-tree-name" onClick={() => { setMode("select"); send("runium-visual-mode", { enabled: true }); send("runium-visual-select", { key: ref.key }); }}>{ref.tag}{ref.attributeValues.id ? " #" + ref.attributeValues.id : ""}</button>
    </div>
    {expanded.has(ref.key) && ref.children.map(key => { const child = mapping?.map.refs.get(key); return child ? tree(child, depth + 1) : null; })}
  </div>;
  const renderedRow = (node: VisualTreeNode, depth: number): React.ReactNode => {
    const children = layerIndex.children.get(node.id) ?? [];
    if (layerSearch && !layerIndex.visible.has(node.id)) return null;
    const expansionKey = "node:" + node.id;
    const ref = node.key ? mapping?.map.refs.get(node.key) : undefined;
    const canDrag = !!ref && !ref.syntax && !busy;
    const layerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
      const buttons = [...(layersPanel.current?.querySelectorAll<HTMLButtonElement>("[data-visual-layer-id]") ?? [])];
      const index = buttons.indexOf(event.currentTarget);
      let next: HTMLButtonElement | undefined;
      if (event.key === "ArrowDown") next = buttons[index + 1];
      else if (event.key === "ArrowUp") next = buttons[index - 1];
      else if (event.key === "Home") next = buttons[0];
      else if (event.key === "End") next = buttons.at(-1);
      else if (event.key === "ArrowRight") {
        if (children.length && !expanded.has(expansionKey)) setExpanded(old => new Set(old).add(expansionKey));
        else if (children.length) next = buttons[index + 1];
      } else if (event.key === "ArrowLeft") {
        if (expanded.has(expansionKey)) setExpanded(old => { const copy = new Set(old); copy.delete(expansionKey); return copy; });
        else next = buttons.find(button => button.dataset.visualLayerId === node.parent);
      } else return;
      event.preventDefault(); next?.focus();
    };
    return <div key={node.id}>
      <div className={"vd-tree-row " + (selections.some(s => s.observation.instanceId === node.id) ? "selected" : "") + (dropTarget === node.id ? " drop-target drop-" + dropPlacement : "")}
        style={{ paddingLeft: 8 + depth * 14 }} draggable={canDrag}
        onMouseEnter={() => { if (mode === "select") send("runium-visual-highlight-node", { id: node.id }); }}
        onMouseLeave={() => setHover(null)}
        onDragStart={e => { if (!canDrag || !node.key) return; draggedLayer.current = node.key; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", "Runium layer"); }}
        onDragEnd={() => { draggedLayer.current = null; setDropTarget(""); }}
        onDragOver={e => {
          const from = draggedLayer.current && mapping?.map.refs.get(draggedLayer.current);
          if (!from || !ref || !mapping) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const fraction = (e.clientY - rect.top) / rect.height;
          const placement: LayerPlacement = fraction < 0.3 ? "before" : fraction > 0.7 ? "after" : "inside";
          if (!canPlaceLayer(from, ref, placement, mapping.map.refs)) { setDropTarget(""); return; }
          e.preventDefault(); e.dataTransfer.dropEffect = "move";
          setDropTarget(node.id); setDropPlacement(placement);
        }}
        onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropTarget(""); }}
        onDrop={e => {
          e.preventDefault();
          const from = draggedLayer.current && mapping?.map.refs.get(draggedLayer.current);
          const placement = dropPlacement, valid = dropTarget === node.id;
          draggedLayer.current = null; setDropTarget("");
          if (!from || !ref || !valid) return;
          run(async () => {
            const op = await planVisualReparent(getProject(), from, ref, placement);
            if (!await studioConfirm(op.impact, "Move layer")) return;
            await checkpoint(); transaction.current.begin(op); await transaction.current.commit(async () => getProject(), persist);
            setNotice("Layer move saved.");
          });
        }}>
        <button type="button" className="vd-tree-toggle" disabled={!children.length} aria-label={(expanded.has(expansionKey) ? "Collapse " : "Expand ") + node.tag}
          onClick={() => setExpanded(old => { const next = new Set(old); if (next.has(expansionKey)) next.delete(expansionKey); else next.add(expansionKey); return next; })}>
          {children.length > 0 && (expanded.has(expansionKey) ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}
        </button>
        <button type="button" className="vd-tree-name" data-visual-layer-id={node.id} onKeyDown={layerKeyDown}
          onFocus={() => { if (mode === "select") send("runium-visual-highlight-node", { id: node.id }); }}
          onBlur={() => setHover(null)} title={node.key ? "Authored element" : "Runtime element · read only"}
          onClick={event => { setMode("select"); send("runium-visual-mode", { enabled: true }); send("runium-visual-select-node", { id: node.id, extend: event.shiftKey || event.metaKey || event.ctrlKey }); }}>
          {node.tag}{node.label ? " " + node.label : ""}{!node.key && <small> · Read only</small>}
        </button>
      </div>
      {(expanded.has(expansionKey) || !!layerSearch) && children.map(child => renderedRow(child, depth + 1))}
    </div>;
  };
  const [width, height] = customViewport ? customSize : sizes[viewport];
  const scale = zoom === "fit" ? Math.min(1, Math.max(0.1, (available - 48) / width)) : Number(zoom);
  const rootRefs = mapping ? [...mapping.map.refs.values()].filter(ref => !ref.parent) : [];
  const bounds = selections.length > 1 ? {
    x: Math.min(...selections.map(s => s.observation.rect.x)),
    y: Math.min(...selections.map(s => s.observation.rect.y)),
    width: Math.max(...selections.map(s => s.observation.rect.x + s.observation.rect.width)) - Math.min(...selections.map(s => s.observation.rect.x)),
    height: Math.max(...selections.map(s => s.observation.rect.y + s.observation.rect.height)) - Math.min(...selections.map(s => s.observation.rect.y)),
  } : null;
  // Compare against the most recently selected object. Bound the number of
  // guides so large selections remain legible and inexpensive to render.
  const measurementGuides = useMemo(() => {
    if (selections.length < 2) return [];
    const anchor = selections[selections.length - 1]!.observation.rect;
    const centerDistance = (r: typeof anchor) => Math.hypot(
      r.x + r.width / 2 - anchor.x - anchor.width / 2,
      r.y + r.height / 2 - anchor.y - anchor.height / 2);
    return selections.slice(0, -1).map(s => s.observation.rect)
      .sort((a, b) => centerDistance(a) - centerDistance(b)).slice(0, 8)
      .flatMap(rect => measureVisualDistance(anchor, rect));
  }, [selections]);
  const zoomToSelection = () => {
    const area = canvas.current;
    if (!area || !selection) return;
    const rect = bounds ?? selection.observation.rect;
    if (rect.width <= 0 || rect.height <= 0) return;
    const next = Math.max(0.1, Math.min(2, (area.clientWidth - 64) / rect.width, (area.clientHeight - 96) / rect.height));
    setZoom(String(next));
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const stage = area.querySelector<HTMLElement>(".vd-frame-wrap");
      if (!stage) return;
      const stageRect = stage.getBoundingClientRect(), areaRect = area.getBoundingClientRect();
      area.scrollLeft += stageRect.left - areaRect.left + (rect.x + rect.width / 2) * next - area.clientWidth / 2;
      area.scrollTop += stageRect.top - areaRect.top + (rect.y + rect.height / 2) * next - area.clientHeight / 2;
    }));
  };
  const sourceText = selection?.ref?.text ? project.files.find(f => f.id === selection.ref?.fileId)?.content
    .slice(selection.ref.text.start, selection.ref.text.end) : undefined;
  const emptyDocument = !!page && /\.html?$/i.test(page.name) && page.id !== "__runium_visual_document__" &&
    !page.content.replace(/<!--[\s\S]*?-->/g, "").match(/<(?:script|iframe|canvas|svg|img|video|audio|input|button|h[1-6]|p|div|section|main|article|header|footer|nav|ul|ol|table|a|form|span|hr)\b/i) &&
    !/<body\b[^>]*>\s*[^\s<]/i.test(page.content);
  const hasHtml = project.files.some(f => /\.html?$/i.test(f.name));
  const runtimeOnly = canvasStatus === "ready" && renderedTree.length > 0 &&
    !renderedTree.some(node => node.key && mapping?.map.refs.has(node.key));
  const resizeHandle = (axis: "width" | "height") => <button type="button" className={"vd-resize-handle " + axis} aria-label={"Resize " + axis}
    disabled={busy} onPointerDown={event => {
      if (!selection?.ref) return;
      const source = project.files.find(f => f.id === selection.ref?.fileId)?.content ?? "";
      const authored = selection.ref.attributes.style;
      const inline = authored ? source.slice(authored.start, authored.end) : "";
      const dimension = new RegExp(axis + "\\s*[:=]\\s*[^;,}]+", "i").exec(inline)?.[0] ?? "";
      if (dimension && /%|(?:rem|em|vw|vh|fr)\b|auto|content|clamp|calc/i.test(dimension) ||
        rules.some(r => r.property === axis && /%|rem|em|vw|vh|fr|auto|content|clamp|calc/i.test(r.value)) || selection.observation.computed[axis] === "auto") {
        setNotice("Use the inspector to change responsive or intrinsic dimensions."); return;
      }
      event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId);
      cancel();
      const size = parseFloat(selection.observation.computed[axis] ?? "") || selection.observation.rect[axis];
      resizeElement.current = { axis, start: axis === "width" ? event.clientX : event.clientY, size, value: size };
    }} onPointerMove={event => {
      const drag = resizeElement.current;
      if (!drag || drag.axis !== axis || !selection?.ref) return;
      drag.value = Math.max(1, Math.round(drag.size + ((axis === "width" ? event.clientX : event.clientY) - drag.start) / scale));
      send("runium-visual-try", { key: selection.ref.key, request: { kind: "inline", property: axis, value: drag.value + "px" } });
    }} onPointerUp={() => {
      const drag = resizeElement.current; resizeElement.current = null;
      if (!drag || !selection?.ref) return;
      const ref = selection.ref, nextValue = drag.value + "px";
      run(async () => {
        const op = await planVisualEdit(getProject(), ref, { kind: "inline", property: axis, value: nextValue });
        transaction.current.begin({ ...op, description: "Visual resize edit", impact: "Sets an inline dimension and may override responsive styles." }); setOperation({ ...op, description: "Visual resize edit", impact: "Sets an inline dimension and may override responsive styles." }); setKind("inline"); setProperty(axis); setValue(nextValue);
        setPlanned(true); setNotice("Resize preview ready. Apply to save the source change.");
      });
    }} onPointerCancel={() => { resizeElement.current = null; cancel(); }}
    onKeyDown={event => {
      if (!selection?.ref || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      const ref = selection.ref, size = parseFloat(selection.observation.computed[axis] ?? "") || selection.observation.rect[axis];
      const nextValue = Math.max(1, Math.round(size + (["ArrowLeft", "ArrowUp"].includes(event.key) ? -1 : 1))) + "px";
      run(async () => {
        const op = await planVisualEdit(getProject(), ref, { kind: "inline", property: axis, value: nextValue });
        transaction.current.begin({ ...op, description: "Visual resize edit", impact: "Sets an inline dimension and may override responsive styles." }); setOperation({ ...op, description: "Visual resize edit", impact: "Sets an inline dimension and may override responsive styles." }); setKind("inline"); setProperty(axis); setValue(nextValue); setPlanned(true);
        send("runium-visual-try", { key: ref.key, request: { kind: "inline", property: axis, value: nextValue } });
        setNotice("Resize preview ready. Apply to save the source change.");
      });
    }} />;
  const cornerHandle = () => <button type="button" className="vd-resize-handle corner" aria-label="Resize corner" disabled={busy}
    onPointerDown={event => {
      if (!selection?.ref) return;
      const source = project.files.find(f => f.id === selection.ref?.fileId)?.content ?? "";
      const range = selection.ref.attributes.style;
      const authored = range ? source.slice(range.start, range.end) : "";
      const responsive = /(?:width|height)\s*[:=]\s*[^;,}]*?(?:%|\b(?:rem|em|vw|vh|fr|auto|content|clamp|calc)\b)/i.test(authored) ||
        rules.some(r => ["width", "height"].includes(r.property) && /%|rem|em|vw|vh|fr|auto|content|clamp|calc/i.test(r.value));
      if (responsive) { setNotice("Use the inspector to change responsive dimensions."); return; }
      event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); cancel();
      const width = parseFloat(selection.observation.computed.width ?? "") || selection.observation.rect.width;
      const height = parseFloat(selection.observation.computed.height ?? "") || selection.observation.rect.height;
      cornerDrag.current = { x: event.clientX, y: event.clientY, width, height, nextWidth: width, nextHeight: height };
    }}
    onPointerMove={event => {
      const d = cornerDrag.current; if (!d || !selection?.ref) return;
      d.nextWidth = Math.max(1, Math.round(d.width + (event.clientX - d.x) / scale));
      d.nextHeight = Math.max(1, Math.round(event.shiftKey ? d.nextWidth * d.height / d.width : d.height + (event.clientY - d.y) / scale));
      send("runium-visual-try", { key: selection.ref.key, request: { kind: "dimensions", width: d.nextWidth + "px", height: d.nextHeight + "px" } });
    }}
    onPointerUp={() => {
      const d = cornerDrag.current; cornerDrag.current = null;
      if (!d || !selection?.ref) return;
      const ref = selection.ref;
      run(async () => {
        const op = await planVisualDimensions(getProject(), ref, d.nextWidth + "px", d.nextHeight + "px");
        transaction.current.begin(op); setOperation(op); setPlanned(true); setNotice("Resize preview ready. Apply to save.");
      });
    }}
    onKeyDown={event => {
      if (!selection?.ref || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      const ref = selection.ref, step = event.shiftKey ? 10 : event.altKey ? 0.5 : 1;
      const w = parseFloat(selection.observation.computed.width ?? "") || selection.observation.rect.width;
      const h = parseFloat(selection.observation.computed.height ?? "") || selection.observation.rect.height;
      const width = Math.max(1, w + (event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0)) + "px";
      const height = Math.max(1, h + (event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0)) + "px";
      run(async () => {
        const op = await planVisualDimensions(getProject(), ref, width, height);
        transaction.current.begin(op); setOperation(op); setPlanned(true);
        send("runium-visual-try", { key: ref.key, request: { kind: "dimensions", width, height } });
        setNotice("Resize preview ready. Apply to save.");
      });
    }}
    onPointerCancel={() => { cornerDrag.current = null; cancel(); }} />;
  const overlay = (r: VisualObservation["rect"], selected: boolean) => <div className={"vd-overlay " + (selected ? "selected" : "")} aria-hidden={selected ? undefined : true} style={{ left: r.x, top: r.y, width: r.width, height: r.height }}>
    {selected && selection?.ref && <>{resizeHandle("width")}{resizeHandle("height")}</>}
  </div>;

  return <section className="visual-dev" aria-label="Visual Dev workspace">
    <header className="vd-toolbar">
      <VisualComponentBrowser project={project} disabled={busy || planned} onSource={openSource} />
      <VisualTokenBrowser project={project} disabled={busy || planned} onChange={changeToken} />
      <div className="vd-tools" role="group" aria-label="Canvas tools">
        <button type="button" disabled={busy} aria-label="Select" title="Select" aria-pressed={mode === "select"} onClick={() => changeMode("select")}><MousePointer2 size={17} /></button>
        <button type="button" disabled={busy} aria-label="Pan" title="Pan" aria-pressed={mode === "pan"} onClick={() => changeMode("pan")}><Hand size={17} /></button>
        <button type="button" disabled={busy} aria-pressed={mode === "interact"} aria-label="Interact" title="Interact" onClick={() => changeMode("interact")}><Code2 size={17} /></button>
        <span className="vd-divider" />
        {([[ "section", "Frame", Frame ], ["heading", "Text", Type ], ["rectangle", "Rectangle", Square ]] as const).map(([tool, label, Icon]) =>
          <button key={tool} type="button" disabled={busy || !page || canvasStatus !== "ready" || (page.id === "__runium_visual_document__" && !selection?.ref)}
            aria-label={label + " tool"} title={label + " tool"} aria-pressed={placingTool === tool}
            onClick={() => placingTool === tool ? changeMode("select") : armTool(tool)}><Icon size={17} /></button>)}
        <button type="button" aria-label="Show object outlines" title="Show object outlines" aria-pressed={outlines}
          disabled={mode !== "select"} onClick={() => setOutlines(!outlines)}><Scan size={17} /></button>
        <div className="vd-insert-anchor">
          <button type="button" disabled={busy} aria-expanded={insertOpen} aria-controls="vd-insert-menu" onClick={() => setInsertOpen(!insertOpen)}><Plus size={17} /> Insert</button>
          {insertOpen && <div id="vd-insert-menu" className="vd-insert-menu" onKeyDown={e => { if (e.key === "Escape") { e.stopPropagation(); setInsertOpen(false); } }}>
            <strong>Insert element</strong>
            <label>Element<select value={element} onChange={e => setElement(e.target.value as VisualElement)}>
              {["Layout", "Content", "Interface", "Graphics", "Patterns"].map(group => <optgroup key={group} label={group}>
                {visualElements.filter(item => item[2] === group).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </optgroup>)}
            </select></label>
            <label>Place<select value={placement} onChange={e => setPlacement(e.target.value as Placement)}>
              <option value="root" disabled={page?.id === "__runium_visual_document__"}>Document body</option>
              {selection?.ref && selection.ref.syntax !== "svg" && <>
                <option value="inside">Inside selection</option><option value="before">Before selection</option><option value="after">After selection</option>
              </>}
            </select></label>
            <label>Text or label (optional)<input value={insertText} maxLength={1000} onChange={e => setInsertText(e.target.value)} /></label>
            {(element === "image" || element === "link") && <label>URL or project path<input value={elementUrl} onChange={e => setElementUrl(e.target.value)} placeholder={element === "image" ? "image.png" : "https://"} /></label>}
            <button type="button" disabled={busy || !page || (placement === "root" ? !/\.html?$/i.test(page.name) || page.id === "__runium_visual_document__" : !selection?.ref || selection.ref.syntax === "svg")} onClick={() => run(() => create())}>Insert and save</button>
            <button type="button" disabled={busy || !page || emptyDocument} onClick={() => {
              armTool(element, insertText, elementUrl);
            }}>Place on canvas</button>
            <button type="button" onClick={() => setInsertOpen(false)}>Close</button>
            {page?.id === "__runium_visual_document__" && <small>Select an authored JSX container to insert into the application.</small>}
          </div>}
        </div>
        <span className="vd-divider" />
        <button type="button" disabled={busy} aria-label="Undo visual edit" onClick={() => run(() => reverse("undo"))}><Undo2 size={17} /></button>
        <button type="button" disabled={busy} aria-label="Redo visual edit" onClick={() => run(() => reverse("redo"))}><Redo2 size={17} /></button>
      </div>
      <div className="vd-tools" role="group" aria-label="Viewport">
        {([["Desktop", Monitor], ["Tablet", Tablet], ["Mobile", Smartphone]] as const).map(([name, Icon]) => <button key={name} type="button" aria-label={name} aria-pressed={!customViewport && viewport === name} onClick={() => { setViewport(name); setCustomViewport(false); }}><Icon size={17} /></button>)}
        <button type="button" aria-label="Custom viewport" aria-pressed={customViewport} onClick={() => setCustomViewport(true)}>Custom</button>
        {customViewport && (["Width", "Height"] as const).map((label, i) => <input key={label} type="number" aria-label={"Viewport " + label}
          min={i ? 200 : 320} max={i ? 2160 : 3840} value={customSize[i]} onChange={e => {
            const n = Number(e.target.value); if (!Number.isFinite(n)) return;
            setCustomSize(old => i ? [old[0], Math.max(200, Math.min(2160, n))] : [Math.max(320, Math.min(3840, n)), old[1]]);
          }} />)}
        <select aria-label="Canvas zoom" value={zoom} onChange={e => setZoom(e.target.value)}>
          <option value="fit">Fit</option><option value="0.5">50%</option><option value="0.75">75%</option><option value="1">100%</option><option value="1.5">150%</option><option value="2">200%</option>
          {!["fit", "0.5", "0.75", "1", "1.5", "2"].includes(zoom) && <option value={zoom}>{Math.round(Number(zoom) * 100)}%</option>}
        </select>
        <button type="button" aria-label="Compare viewports" aria-pressed={comparing} disabled={busy || planned || !srcDoc || canvasStatus !== "ready"}
          onClick={() => setComparing(value => !value)}>Compare</button>
        <button type="button" aria-label="Zoom to selection" title="Zoom to selection" disabled={!selection} onClick={zoomToSelection}>Selection</button>
      </div>
    </header>
    <div className="vd-body" style={{ gridTemplateColumns: (collapsed[0] ? 36 : layout[0]) + "px 5px minmax(0,1fr) 5px " + (collapsed[1] ? 36 : layout[1]) + "px" }}>
      <aside className="vd-panel vd-layers" data-collapsed={collapsed[0]}>
        <header><button type="button" aria-label={collapsed[0] ? "Expand Layers" : "Collapse Layers"} onClick={() => setCollapsed(([a,b]) => [!a,b])}>{collapsed[0] ? "›" : "Layers"}</button></header>
        {!collapsed[0] && <div className="vd-panel-scroll" ref={layersPanel}>
          {pages.length > 0 && <select aria-label="Project document" value={pageId} onChange={e => setPageId(e.target.value)}>{pages.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>}
          {renderedTree.length > 0 && <input className="vd-layer-search" aria-label="Search layers" placeholder="Search layers" value={layerSearch} onChange={e => setLayerSearch(e.target.value)} />}
          {layerSearch && !layerIndex.visible.size && <p>No matching layers.</p>}
          {renderedTree.length ? renderedTree.filter(node => !node.parent).map(node => renderedRow(node, 0)) : rootRefs.map(ref => tree(ref, 0))}
          {!rootRefs.length && !renderedTree.length && <p>{canvasStatus === "ready" ? "No editable elements in this document yet." : "Layers appear when the preview is ready."}</p>}
        </div>}
      </aside>
      {separator(0)}
      <div className="vd-canvas" ref={canvas}>
        {canvasStatus !== "ready" && page && <div className="vd-canvas-message" aria-live="polite">
          <strong>{canvasStatus === "failed" ? /dependenc|cannot resolve|not found|could not resolve/i.test(previewError) ? "Dependency or source missing" : "Preview failed" : canvasStatus === "compiling" ? "Compiling application" : canvasStatus === "rendering" ? "Rendering application" : "Preparing preview"}</strong>
          {canvasStatus === "failed" && <>
            <p>{previewError}</p><button type="button" onClick={() => setRetry(n => n + 1)}>Retry preview</button>
            <button type="button" onClick={() => {
              const source = project.files.find(f => f.id === page.id) ?? project.files.find(f => f.name === project.entryFile);
              if (diagnosticSource) openSource(diagnosticSource.id, diagnosticSource.offset);
              else if (source) openSource(source.id, 0);
            }}>{diagnosticSource ? "Open error source" : "Open document source"}</button>
          </>}
        </div>}
        {canvasStatus === "ready" && mappingWarning && <div className="vd-canvas-message" aria-live="polite">Source mapping unavailable: {mappingWarning}. The preview remains available.</div>}
        {runtimeOnly && !mappingWarning && <div className="vd-canvas-message" aria-live="polite">
          <strong>Preview rendered · read only</strong><p>These runtime elements have no supported authored mapping. Select another document or edit the source in Pro Dev.</p>
        </div>}
        {comparing && srcDoc && <VisualViewportComparison srcDoc={srcDoc} onEdit={name => {
          setViewport(name); setCustomViewport(false); setComparing(false);
        }} />}
        {page ? <div className="vd-stage" aria-hidden={comparing || undefined} style={{ width: width * scale, ...(comparing ? { position: "absolute", visibility: "hidden", pointerEvents: "none" } : {}) }}>
          <div className="vd-caption"><span>{page.name}</span><span>{customViewport ? "Custom" : viewport}</span></div>
          <div style={{ width: width * scale, height: height * scale, overflow: "hidden" }}>
            <div className="vd-frame-wrap" style={{ width, height, transform: "scale(" + scale + ")" }}>
              {srcDoc && <iframe title="Visual Dev canvas" ref={frame} sandbox="allow-scripts" srcDoc={srcDoc}
                style={{ pointerEvents: placingTool && !placementReady ? "none" : undefined }} onLoad={() => {
                send("runium-visual-mode", { enabled: modeRef.current === "select" || Boolean(armedCreation.current) });
                send("runium-visual-outlines", { enabled: outlines && modeRef.current === "select" });
                if (armedCreation.current) { setPlacementReady(false); send("runium-visual-place", { enabled: true }); }
                const saved = restorePage.current;
                restorePage.current = undefined;
                if (saved) {
                  if (canvas.current) { canvas.current.scrollLeft = saved.left; canvas.current.scrollTop = saved.top; }
                  const target = saved.selection && [...(mapRef.current?.map.refs.values() ?? [])].find(ref =>
                    ref.fileId === saved.selection?.fileId && ref.start === saved.selection.start && ref.tag === saved.selection.tag);
                  if (target && modeRef.current === "select") send("runium-visual-select", { key: target.key });
                }
              }} />}
              {canvasStatus === "ready" && emptyDocument && !placingTool && <div className="vd-empty-canvas">
                <strong>Start designing</strong><p>Insert an element into this document to begin.</p>
                <button type="button" onClick={() => { setPlacement("root"); setInsertOpen(true); }}>Insert element</button>
              </div>}
              {mode === "select" && guides.map(g => <div key={g.axis} className="vd-guide" style={g.axis === "x" ? { left: g.at, top: 0, height, width: 1 } : { top: g.at, left: 0, width, height: 1 }} />)}
              {placingTool && <div className="vd-placement-hint" data-placement-ready={placementReady} aria-hidden="true">
                {placementReady ? "Click to place " + visualElements.find(([id]) => id === placingTool)?.[1] + " · Esc to cancel" : "Preparing placement…"}
              </div>}
              {placementBox && <div className="vd-overlay selected" style={{ left: placementBox.x, top: placementBox.y, width: placementBox.width, height: placementBox.height }} />}
              {mode === "select" && hover && overlay(hover.rect, false)}
              {mode === "select" && selections.map((s, i) => <div key={s.observation.instanceId ?? i} className="vd-overlay selected" style={{ left: s.observation.rect.x, top: s.observation.rect.y, width: s.observation.rect.width, height: s.observation.rect.height }}>
                {selections.length === 1 && s.ref && <>{resizeHandle("width")}{resizeHandle("height")}{cornerHandle()}</>}
              </div>)}
              {mode === "select" && bounds && <div className="vd-overlay vd-bounds" style={{ left: bounds.x, top: bounds.y, width: bounds.width, height: bounds.height }} />}
              {mode === "select" && measurementGuides.length > 0 && <div className="vd-measurements" aria-hidden="true">
                <svg width={width} height={height}>
                  {measurementGuides.map((g, i) => {
                    const horizontal = g.axis === "x", x2 = g.x + (horizontal ? g.length : 0), y2 = g.y + (horizontal ? 0 : g.length);
                    const tick = 4 / scale;
                    return <g key={i} strokeWidth={1 / scale}>
                      <line x1={g.x} y1={g.y} x2={x2} y2={y2} />
                      <line x1={g.x - (horizontal ? 0 : tick)} y1={g.y - (horizontal ? tick : 0)} x2={g.x + (horizontal ? 0 : tick)} y2={g.y + (horizontal ? tick : 0)} />
                      <line x1={x2 - (horizontal ? 0 : tick)} y1={y2 - (horizontal ? tick : 0)} x2={x2 + (horizontal ? 0 : tick)} y2={y2 + (horizontal ? tick : 0)} />
                    </g>;
                  })}
                </svg>
                {measurementGuides.map((g, i) => <span key={i} className="vd-measurement-label" style={{
                  left: g.x + (g.axis === "x" ? g.length / 2 : 0),
                  top: g.y + (g.axis === "y" ? g.length / 2 : 0),
                  transform: "translate(-50%, -50%) scale(" + 1 / scale + ")",
                }}>{formatVisualDistance(g.length)}</span>)}
              </div>}
              {mode === "pan" && <div className="vd-pan" onPointerDown={e => { const c = canvas.current!; pan.current = { x:e.clientX, y:e.clientY, left:c.scrollLeft, top:c.scrollTop }; e.currentTarget.setPointerCapture(e.pointerId); }}
                onPointerMove={e => { if (pan.current && canvas.current) { canvas.current.scrollLeft = pan.current.left + pan.current.x - e.clientX; canvas.current.scrollTop = pan.current.top + pan.current.y - e.clientY; } }}
                onPointerUp={() => { pan.current = null; }} onPointerCancel={() => { pan.current = null; }} />}
            </div>
          </div>
          <div className="vd-caption vd-dimensions">{width} × {height}</div>
        </div> : <div className="vd-canvas-message">
          <strong>{hasHtml ? "Document not loaded" : "Start designing"}</strong>
          <p>{hasHtml ? "Load the HTML file in Pro Dev to edit it here." : "Create an HTML document to start designing."}</p>
          {!hasHtml && <button type="button" disabled={busy} onClick={() => run(() => create(true))}>Create HTML document</button>}
        </div>}
      </div>
      {separator(1)}
      <aside className="vd-panel vd-inspector" data-collapsed={collapsed[1]}>
        <header><button type="button" aria-label={collapsed[1] ? "Expand Properties" : "Collapse Properties"} onClick={() => setCollapsed(([a,b]) => [a,!b])}>{collapsed[1] ? "‹" : "Properties"}</button></header>
        {!collapsed[1] && <div className="vd-panel-scroll vd-properties"><fieldset disabled={busy}>
          {selection?.ref ? <>
            <div className="vd-object-actions">
              <button type="button" disabled={busy} onClick={() => run(openInlineSource)}>Edit source here</button>
              {onAskVibe && <button type="button" disabled={busy || planned || selections.length !== 1} onClick={() => run(async () => {
                const ref = selection.ref!;
                const current = getProject();
                if (await studioProjectRevisionId(current) !== ref.revision) throw new Error("Selection changed. Select the element again.");
                const excerpt = visualContextExcerpt(current, ref, rules);
                await onAskVibe(ref.fileId, ref.tag + " · " + ref.path, excerpt);
              })}><Sparkles size={14} /> Ask Vibe Code</button>}
              <button type="button" disabled={mode !== "select"} onClick={() => send("runium-visual-reveal-node", { id: selection.observation.instanceId })}>Reveal on canvas</button>
              <button type="button" disabled={mode !== "select" || !renderedTree.find(node => node.id === selection.observation.instanceId)?.parent}
                onClick={() => {
                  const parent = renderedTree.find(node => node.id === selection.observation.instanceId)?.parent;
                  if (parent) send("runium-visual-select-node", { id: parent });
                }}>Select parent</button>
            </div>
            <VisualInspector key={selection.ref.key} element={selection.ref} observation={selection.observation} busy={busy}
              text={sourceText !== undefined ? new DOMParser().parseFromString(sourceText, "text/html").body.textContent ?? "" : undefined}
              count={selections.length}
              commonValues={selections.length > 1 ? Object.fromEntries(Object.entries(selection.observation.computed)
                .filter(([key, value]) => selections.every(s => s.observation.computed[key] === value))) : undefined}
              onTextPreview={value => previewInspector({ kind: "text", value })}
              onSvgPreview={(name, value) => previewInspector({ kind: "svg", name, value })}
              onLayoutPreview={previewLayout}
              onPreview={(property, value) => previewInspector({ kind: "inline", property, value })} onSource={() => openSource(selection.ref!.fileId, selection.ref!.start)}
              onAction={action => run(() => structure(action === "up" || action === "down" ? { kind: "move", direction: action } : { kind: action }))} />
            {selections.length === 1 && !selection.ref.syntax && <VisualResponsiveEditor key={selection.ref.key} rules={rules} busy={busy} onPreview={previewResponsive} />}
            {!selection.ref.syntax && selections.length === 1 && <VisualTokenBinding project={project} disabled={busy} onPreview={(property, token) => run(async () => {
              const ref = selection.ref!;
              const op = await planVisualTokenBinding(getProject(), ref, property, token);
              send("runium-visual-reset");
              transaction.current.begin(op); setOperation(op); setPlanned(true);
              send("runium-visual-try", { key: ref.key, request: { kind: "inline", property, value: "var(" + token + ")" } });
              setNotice("Token binding preview ready. Apply to save.");
            })} />}
            {planned && <div className="vd-actions"><button type="button" disabled={busy} onClick={() => run(save)}>Apply and save</button><button type="button" disabled={busy} onClick={cancel}>Cancel</button></div>}
            <details className="vd-advanced"><summary>Source and text editing</summary>
            <label>Property type<select value={kind} onChange={e => changeKind(e.target.value as typeof kind)}>
              <option value="inline">Inline style</option><option value="text" disabled={!selection.ref.text}>Static text</option><option value="attribute">Attribute</option><option value="css" disabled={!rules.length}>Stylesheet rule</option>
            </select></label>
            {kind === "inline" && <label>Property<select value={property} onChange={e => { cancel(); setProperty(e.target.value); setValue(selection.observation.computed[visualComputedKey(e.target.value)] ?? ""); }}>
              {fields.map(([id, label]) => <option value={id} key={id}>{label}</option>)}
            </select></label>}
            {kind === "css" && <><label>Authored rule<select value={ruleIndex} onChange={e => {
              cancel(); const index = Number(e.target.value); setRuleIndex(index); setValue(rules[index]?.value ?? ""); setSharedRule(false);
            }}>{rules.map((rule, index) => <option key={index} value={index}>{rule.path} · {rule.media ? "@media " + rule.media : "Base"} · {rule.selector} · {rule.property}</option>)}</select></label>
              <p>{rules[ruleIndex]?.media ? "Responsive rule: " + rules[ruleIndex]?.media + ". " : "Base rule. "}Changes affect every element matching this rule. The preview shows the selected element.</p>
              <label className="vd-checkbox"><input type="checkbox" checked={sharedRule} onChange={e => setSharedRule(e.target.checked)} /> Apply to all matches</label></>}
            {kind === "attribute" && <label>Attribute<select value={attribute} onChange={e => {
              cancel(); const next = e.target.value as typeof attribute; setAttribute(next); setValue(selection.ref?.attributeValues[next] ?? "");
            }}><option value="title">Title</option><option value="aria-label">ARIA label</option><option value="class">Class</option></select></label>}
            <label>{kind === "text" ? "Text" : "Value"}<input value={value} onChange={e => { setValue(e.target.value); if (planned) cancel(); }} /></label>
            <button type="button" disabled={busy || (kind === "inline" && !value) || (kind === "css" && !sharedRule)} onClick={() => run(preview)}>Preview change</button>
            {planned && operation && <details><summary>Source change</summary>{operation.edits.map((edit, index) => <div key={index}>
                <small>{project.files.find(file => file.id === edit.fileId)?.name}</small>
                <pre>Before: {edit.expected.slice(0, 1000)}{"\n"}After: {edit.replacement.slice(0, 1000)}</pre>
              </div>)}</details>}
            </details>
            {selection.ref.syntax === "jsx" && <details className="vd-advanced"><summary>Create component</summary>
              <label>Component name<input value={componentName} placeholder="CardHeader" onChange={e => setComponentName(e.target.value)} /></label>
              <button type="button" disabled={busy || !componentName.trim()} onClick={() => run(async () => {
                const op = await planVisualExtractComponent(getProject(), selection.ref!, componentName.trim());
                if (!await studioConfirm(op.impact, "Create component")) return;
                await checkpoint(); transaction.current.begin(op); await transaction.current.commit(async () => getProject(), persist);
                setComponentName(""); setNotice("Component created and saved.");
              })}>Create component</button>
            </details>}
            {!selection.ref.syntax && mapping && <details className="vd-advanced"><summary>Move layer</summary>
              <label>Move into<select aria-label="Move layer into"
                value={moveChoice?.from === selection.ref.key ? moveChoice.target : ""}
                onChange={e => setMoveChoice({ from: selection.ref!.key, target: e.target.value })}>
                <option value="">Choose a container</option>
                {[...mapping.map.refs.values()].filter(target => canPlaceLayer(selection.ref!, target, "inside", mapping.map.refs))
                  .map(target => <option key={target.key} value={target.key}>{target.tag}{target.attributeValues.id ? " #" + target.attributeValues.id : ""} · line {layerLines.get(target.key)}</option>)}
              </select></label>
              <button type="button" disabled={busy || moveChoice?.from !== selection.ref.key || !moveChoice.target}
                onClick={() => run(async () => {
                  const target = moveChoice && mapping.map.refs.get(moveChoice.target), from = selection.ref;
                  if (!target || !from || moveChoice?.from !== from.key) return;
                  const op = await planVisualReparent(getProject(), from, target, "inside");
                  if (!await studioConfirm(op.impact, "Move layer")) return;
                  await checkpoint(); transaction.current.begin(op); await transaction.current.commit(async () => getProject(), persist);
                  setMoveChoice(null); setNotice("Layer move saved.");
                })}>Move layer</button>
            </details>}
            {selection.ref.tag === "div" && !selection.ref.syntax && <details className="vd-advanced"><summary>Container actions</summary>
              <button type="button" onClick={() => run(async () => {
                const op = await planVisualGroup(getProject(), [selection.ref!], true);
                if (!await studioConfirm(op.impact, "Ungroup container")) return;
                await checkpoint(); transaction.current.begin(op); await transaction.current.commit(async () => getProject(), persist);
                setNotice("Ungroup saved.");
              })}>Ungroup</button>
            </details>}
            {selections.length > 1 && <div className="vd-actions">
              {(["left", "top", "center-x", "center-y", "distribute-x", "distribute-y"] as const).map(action =>
                <button key={action} type="button" onClick={() => run(async () => {
                  const targets = selections.map(s => {
                    if (!s.ref) throw new Error("Read only elements cannot be aligned.");
                    return { ref: s.ref, ...s.observation.rect, position: s.observation.computed.position ?? "", translate: s.observation.computed.translate ?? "" };
                  });
                  const op = await planVisualAlignment(getProject(), targets, action);
                  if (!await studioConfirm(op.impact, "Align selection")) return;
                  await checkpoint(); transaction.current.begin(op); await transaction.current.commit(async () => getProject(), persist);
                  setNotice("Alignment saved.");
                })}>{action}</button>)}
              <button type="button" onClick={() => run(async () => {
                if (selections.some(s => !s.ref)) throw new Error("Read only elements cannot be grouped.");
                const op = await planVisualGroup(getProject(), selections.map(s => s.ref!));
                if (!await studioConfirm(op.impact, "Group selection")) return;
                await checkpoint(); transaction.current.begin(op); await transaction.current.commit(async () => getProject(), persist);
                setNotice("Group saved.");
              })}>Group selection</button>
            </div>}
            <details className="vd-advanced"><summary>Insert into container</summary>

              <label>Element<select value={insertTag} onChange={e => setInsertTag(e.target.value as typeof insertTag)}>
                {["p", "h2", "section", "button", "rectangle", "ellipse"].map(tag => <option key={tag} value={tag}>{tag}</option>)}
              </select></label>
              {!["rectangle", "ellipse"].includes(insertTag) && <label>Content<input value={insertText} onChange={e => setInsertText(e.target.value)} /></label>}
              <button type="button" disabled={busy} onClick={() => run(() => structure({ kind: "insert", tag: insertTag, text: insertText }))}>Insert element</button>
              <label>SVG shape<select aria-label="SVG shape" value={shape} onChange={e => setShape(e.target.value as typeof shape)}>
                {["rectangle", "rounded", "ellipse", "circle", "line", "arrow", "polygon", "star", "text"].map(s => <option key={s}>{s}</option>)}
              </select></label>
              <button type="button" onClick={() => run(() => structure({ kind: "shape", shape }))}>Insert shape</button>
            </details>
          </> : <p>{selection ? "This runtime element has no editable source mapping." : "Select an element on the canvas or in Layers."}</p>}
        </fieldset></div>}
      </aside>
    </div>
    {sourceDraft && <section className="vd-source-draft" aria-label="Selected object source">
      <header><strong>{sourceDraft.ref.path} · {sourceDraft.ref.tag}</strong>
        <span>{mapping && mapping.revision !== sourceDraft.ref.revision ? "Source changed · reopen the object to edit" : "Source fragment"}</span>
        <button type="button" disabled={busy} onClick={() => run(async () => {
          if (sourceDraft.value !== sourceDraft.original && !await studioConfirm("Discard this unsaved source draft?", "Discard draft")) return;
          setSourceDraft(null);
        })}>Close</button></header>
      <textarea aria-label="Object source code" spellCheck={false} maxLength={20000} value={sourceDraft.value}
        onChange={e => setSourceDraft(old => old ? { ...old, value: e.target.value } : old)} />
      <button type="button" disabled={busy || sourceDraft.value === sourceDraft.original || !!mapping && mapping.revision !== sourceDraft.ref.revision}
        onClick={() => run(saveInlineSource)}>Save source fragment</button>
    </section>}
    <footer className="vd-status" role="status"><span>{selections.length > 1 ? selections.length + " selected" : selection ? selection.observation.tag : "No selection"}</span><span>{bounds || selection?.observation.rect ? Math.round((bounds ?? selection!.observation.rect).width) + " × " + Math.round((bounds ?? selection!.observation.rect).height) + "px" : ""}</span>
      {mode === "select" && measurementGuides.length > 0 && <span className="vd-sr-only">Distances: {measurementGuides.map(g => (g.axis === "x" ? "Horizontal " : "Vertical ") + formatVisualDistance(g.length)).join(", ")}</span>}<span>{customViewport ? "Custom" : viewport} · {Math.round(scale * 100)}%</span><span>{notice || "Local source"}</span></footer>
  </section>;
}
