import { useLayoutEffect, useRef, type RefObject } from "react";

/** The frame stays in one DOM location while workbench panels move or remount. */
export function CodeStudioPreviewSurface({ frameRef, srcDoc, nativeUrl, stopped, width, height, onLoad, expanded = false }: {
  frameRef: RefObject<HTMLIFrameElement | null>; srcDoc: string; nativeUrl?: string; stopped: boolean;
  width: string; height: string; onLoad: () => void; expanded?: boolean;
}) {
  const surface = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let animation = 0;
    const update = () => {
      const node = surface.current;
      if (!node) return;
      const slots = Array.from(document.querySelectorAll<HTMLElement>("[data-runium-preview-slot]"));
      const slot = slots.find(element => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && getComputedStyle(element).visibility !== "hidden" &&
          element.checkVisibility({ checkVisibilityCSS: true });
      });
      if (!slot || stopped) { node.style.visibility = "hidden"; return; }
      const rect = slot.getBoundingClientRect();
      Object.assign(node.style, {
        visibility: "visible", left: rect.left + "px", top: rect.top + "px",
        width: rect.width + "px", height: rect.height + "px",
      });
    };
    const schedule = () => { cancelAnimationFrame(animation); animation = requestAnimationFrame(update); };
    const observer = new ResizeObserver(schedule);
    observer.observe(document.documentElement);
    const mutations = new MutationObserver(records => { if (records.some(record => !surface.current?.contains(record.target))) schedule(); });
    mutations.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "hidden"] });
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    // Observe docking geometry as well as viewport changes.
    const slots = new ResizeObserver(schedule);
    const refreshSlots = () => document.querySelectorAll("[data-runium-preview-slot]").forEach(slot => slots.observe(slot));
    const docking = new MutationObserver(() => { refreshSlots(); schedule(); });
    docking.observe(document.body, { childList: true, subtree: true });
    refreshSlots(); schedule();
    return () => { cancelAnimationFrame(animation); observer.disconnect(); mutations.disconnect(); slots.disconnect(); docking.disconnect();
      window.removeEventListener("resize", schedule); window.removeEventListener("scroll", schedule, true); };
  }, [stopped]);
  return <div ref={surface} className={`runium-preview-surface${expanded ? " is-expanded" : ""}`} aria-hidden={stopped}>
    {!stopped && !nativeUrl && srcDoc === "about:blank" && <div role="status" style={{ margin: "auto", padding: 16, color: "#454b54", fontSize: 13 }}>Preparing preview…</div>}
    {!stopped && (nativeUrl || srcDoc !== "about:blank") && <iframe ref={frameRef} title="Runium Preview" sandbox={nativeUrl ? "allow-scripts allow-same-origin allow-forms" : "allow-scripts allow-forms"} src={nativeUrl} srcDoc={nativeUrl ? undefined : srcDoc}
      className="cp-iframe" style={{ width, height }} onLoad={onLoad} />}
  </div>;
}
