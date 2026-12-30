// Mobile browsers differ in whether the on-screen keyboard resizes the layout viewport.
// Only constrain the shell while an editable element is focused and the visual viewport shrinks.
export function installMobileViewportSizing() {
  const viewport = window.visualViewport;
  if (!viewport) return () => undefined;
  const root = document.documentElement;
  let frame = 0;
  const update = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const active = document.activeElement;
      const editing = active instanceof HTMLElement &&
        (active.isContentEditable || active instanceof HTMLTextAreaElement ||
          (active instanceof HTMLInputElement && !["checkbox", "radio", "button", "file"].includes(active.type)));
      const keyboardVisible = window.matchMedia("(max-width: 767px)").matches &&
        viewport.scale === 1 && editing && window.innerHeight - viewport.height > 100;
      if (keyboardVisible) root.style.setProperty("--rn-visual-viewport-height", `${viewport.height}px`);
      else root.style.removeProperty("--rn-visual-viewport-height");
    });
  };
  viewport.addEventListener("resize", update);
  window.addEventListener("resize", update);
  document.addEventListener("focusin", update);
  document.addEventListener("focusout", update);
  update();
  return () => {
    cancelAnimationFrame(frame);
    viewport.removeEventListener("resize", update);
    window.removeEventListener("resize", update);
    document.removeEventListener("focusin", update);
    document.removeEventListener("focusout", update);
    root.style.removeProperty("--rn-visual-viewport-height");
  };
}
