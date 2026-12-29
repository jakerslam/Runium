// Share the same module request between intent preloading and React.lazy.
export const loadVibeWorkspace = () => import("./CodeStudioVibeWorkspace");

export function preloadVibeWorkspace() {
  void loadVibeWorkspace().catch(() => undefined);
}

export const visualDevEnabled = import.meta.env.VITE_VISUAL_DEV_ENABLED !== "false";
export const loadVisualDevWorkspace = () => import("./VisualDevWorkspace");
