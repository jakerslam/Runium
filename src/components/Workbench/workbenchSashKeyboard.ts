import type { DockviewApi } from "dockview-react";

/** Add keyboard resizing to Dockview's pointer sashes using its group sizing API. */
export function enableWorkbenchSashKeyboard(root: HTMLElement, api: DockviewApi) {
  function describe(sash: HTMLElement) {
    const rect = sash.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const vertical = rect.height > rect.width;
    const candidates = api.groups.map(group => ({ group, rect: group.element.getBoundingClientRect() }))
      .filter(item => vertical
        ? Math.abs(item.rect.right - rect.left) < 6 && item.rect.bottom > rect.top && item.rect.top < rect.bottom
        : Math.abs(item.rect.bottom - rect.top) < 6 && item.rect.right > rect.left && item.rect.left < rect.right)
      .sort((a, b) => vertical ? b.rect.height - a.rect.height : b.rect.width - a.rect.width);
    const candidate = candidates[0];
    if (!candidate) return;
    return { ...candidate, vertical, size: Math.round(vertical ? candidate.rect.width : candidate.rect.height) };
  }
  function refresh() {
    root.querySelectorAll<HTMLElement>(".dv-sash.dv-enabled").forEach(sash => {
      const info = describe(sash);
      if (!info) return;
      sash.tabIndex = 0;
      sash.setAttribute("role", "separator");
      sash.setAttribute("aria-label", info.vertical ? "Resize workspace width" : "Resize workspace height");
      sash.setAttribute("aria-orientation", info.vertical ? "vertical" : "horizontal");
      sash.setAttribute("aria-valuenow", String(info.size));
      sash.setAttribute("aria-valuemin", info.vertical ? "120" : "90");
      const bounds = root.getBoundingClientRect();
      sash.setAttribute("aria-valuemax", String(Math.round(info.vertical ? bounds.width : bounds.height)));
      sash.setAttribute("aria-valuetext", `${info.size} pixels`);
    });
  }
  function onKeyDown(event: KeyboardEvent) {
    const sash = event.target;
    if (!(sash instanceof HTMLElement) || !sash.matches(".dv-sash.dv-enabled")) return;
    const info = describe(sash);
    if (!info) return;
    const negative = info.vertical ? "ArrowLeft" : "ArrowUp";
    const positive = info.vertical ? "ArrowRight" : "ArrowDown";
    if (event.key !== negative && event.key !== positive) return;
    event.preventDefault();
    event.stopPropagation();
    const step = event.shiftKey ? 40 : 10;
    const size = Math.max(info.vertical ? 120 : 90, info.size + (event.key === positive ? step : -step));
    info.group.api.setSize(info.vertical ? { width: size } : { height: size });
    refresh();
  }
  const observer = new MutationObserver(refresh);
  observer.observe(root, { childList: true, subtree: true });
  const resize = new ResizeObserver(refresh);
  resize.observe(root);
  root.addEventListener("keydown", onKeyDown, true);
  refresh();
  const layout = api.onDidLayoutChange(refresh);
  return () => {
    observer.disconnect(); resize.disconnect(); layout.dispose();
    root.removeEventListener("keydown", onKeyDown, true);
  };
}
