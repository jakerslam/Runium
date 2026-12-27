// Share the same module request between intent preloading and React.lazy.
export const loadVibeWorkspace = () => import("./CodeStudioVibeWorkspace");

export function preloadVibeWorkspace() {
  void loadVibeWorkspace().catch(() => undefined);
}
