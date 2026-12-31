// Mobile browsers differ in whether the on-screen keyboard resizes the layout viewport.
// Only constrain the shell while an editable element is focused and the visual viewport shrinks.
export function installMobileViewportSizing() {
  const viewport = window.visualViewport;
  if (!viewport) return () => undefined;
  const root = document.documentElement;
  let frame = 0;
  let baselineHeight = Math.max(window.innerHeight, viewport.height);
  let baselineWidth = window.innerWidth;
  const update = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const active = document.activeElement;
      const editing = active instanceof HTMLElement &&
        (active.isContentEditable || active instanceof HTMLTextAreaElement ||
          (active instanceof HTMLInputElement && !["checkbox", "radio", "button", "file"].includes(active.type)));
      if (Math.abs(window.innerWidth - baselineWidth) > 80) {
        baselineWidth = window.innerWidth;
        baselineHeight = Math.max(window.innerHeight, viewport.height);
      }
      if (!editing) baselineHeight = Math.max(window.innerHeight, viewport.height);
      const keyboardVisible = window.matchMedia("(max-width: 767px), (max-width: 1000px) and (max-height: 500px) and (pointer: coarse)").matches &&
        viewport.scale === 1 && editing && baselineHeight - viewport.height > 120;
      const previous = root.dataset.mobileKeyboard === "open";
      if (keyboardVisible) root.dataset.mobileKeyboard = "open";
      else delete root.dataset.mobileKeyboard;
      if (previous !== keyboardVisible) window.dispatchEvent(new Event("runium-mobile-keyboard"));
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
    delete root.dataset.mobileKeyboard;
  };
}
