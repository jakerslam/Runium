import { useEffect, useRef, useState, type ReactNode } from "react";
import { loadLibraryProject } from "./Utilities/codePlaygroundStorage";

// The sandbox has an opaque origin, so it reports whether it painted content.
const visibilityProbe = `<script>
(() => {
  let previous;
  const check = () => {
    const bodyText = Array.from(document.body?.childNodes || []).some(node => node.nodeType === 3 && node.textContent.trim());
    const visible = bodyText || Array.from(document.body?.querySelectorAll("*") || []).some(el => {
      if (el.matches("script,style,link,meta,template,noscript")) return false;
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0 ||
          rect.width <= 0 || rect.height <= 0 || rect.bottom <= 0 || rect.right <= 0 ||
          rect.top >= innerHeight || rect.left >= innerWidth) return false;
      const hasText = Array.from(el.childNodes).some(node => node.nodeType === 3 && node.textContent.trim());
      return hasText || el.matches("img,svg,canvas,video,iframe,input,button,select,textarea,hr") ||
        style.backgroundImage !== "none" || style.backgroundColor !== "rgba(0, 0, 0, 0)";
    });
    if (visible !== previous) {
      previous = visible;
      parent.postMessage({ type: "library-preview-visibility", visible }, "*");
    }
  };
  let pending;
  const schedule = () => { clearTimeout(pending); pending = setTimeout(check, 80); };
  new MutationObserver(schedule).observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
  addEventListener("load", schedule);
  schedule();
})();
</script>`;

/** Render the same project document used by Studio, once the card is nearby. */
export function ProjectCardPreview({ projectId, fallback }: { projectId: string; fallback: ReactNode }) {
  const container = useRef<HTMLSpanElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [document, setDocument] = useState("");
  const [visible, setVisible] = useState(false);
  const [scale, setScale] = useState(0);
  const [nearby, setNearby] = useState(false);

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.source === frame.current?.contentWindow && event.data?.type === "library-preview-visibility" &&
          typeof event.data.visible === "boolean") setVisible(event.data.visible);
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    if (typeof ResizeObserver === "undefined" || typeof IntersectionObserver === "undefined") { setNearby(true); setScale(1); return; }
    const resize = new ResizeObserver(() => setScale(element.clientWidth / 960));
    resize.observe(element);
    const intersection = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setNearby(true);
        intersection.disconnect();
      }
    }, { rootMargin: "150px" });
    intersection.observe(element);
    return () => { resize.disconnect(); intersection.disconnect(); };
  }, []);

  useEffect(() => {
    if (!nearby) return;
    let cancelled = false;
    let urls: string[] = [];
    const controller = new AbortController();
    void (async () => {
      try {
        const project = await loadLibraryProject(projectId);
        const [{ preparePlaygroundProject }, { compileSandboxProject }, { buildSandboxedSrcDoc }] = await Promise.all([
          import("./Utilities/playgroundPipeline"),
          import("./Utilities/codePlaygroundCompiler"),
          import("./Utilities/codePlaygroundHelpers"),
        ]);
        const prepared = await preparePlaygroundProject(project, { signal: controller.signal });
        const hasScript = prepared.files.some(file => /\.(?:[cm]?[jt]sx?)$/i.test(file.name) && !file.content.startsWith("data:"));
        const compiled = hasScript ? await compileSandboxProject(prepared, undefined, controller.signal) : prepared;
        if (cancelled) return;
        const preview = buildSandboxedSrcDoc(compiled, "library-thumbnail");
        urls = preview.blobUrls;
        setVisible(false);
        setDocument(preview.srcDoc + visibilityProbe);
      } catch {
        // An unavailable build keeps the card's technology icon.
      }
    })();
    return () => { cancelled = true; controller.abort(); urls.forEach(url => URL.revokeObjectURL(url)); };
  }, [nearby, projectId]);

  return <span ref={container} className="home-card-preview">
    {!visible && fallback}
    {document && <iframe ref={frame} title="Project UI preview" tabIndex={-1} aria-hidden="true" sandbox="allow-scripts"
      srcDoc={document} style={{ width: 960, height: 540, transform: `scale(${scale})`, opacity: visible ? 1 : 0 }} />}
  </span>;
}
