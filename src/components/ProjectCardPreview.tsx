import { useEffect, useRef, useState, type ReactNode } from "react";
import { loadLibraryProject } from "./Utilities/codePlaygroundStorage";

/** Render the same project document used by Studio, once the card is nearby. */
export function ProjectCardPreview({ projectId, fallback }: { projectId: string; fallback: ReactNode }) {
  const container = useRef<HTMLSpanElement>(null);
  const [document, setDocument] = useState("");
  const [scale, setScale] = useState(0);
  const [nearby, setNearby] = useState(false);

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
        setDocument(preview.srcDoc);
      } catch {
        // An unavailable build keeps the card's technology icon.
      }
    })();
    return () => { cancelled = true; controller.abort(); urls.forEach(url => URL.revokeObjectURL(url)); };
  }, [nearby, projectId]);

  return <span ref={container} className="home-card-preview">
    {document ? <iframe title="Project UI preview" tabIndex={-1} aria-hidden="true" sandbox="allow-scripts"
      srcDoc={document} style={{ width: 960, height: 540, transform: `scale(${scale})` }} /> : fallback}
  </span>;
}
