/** Standalone asset and route paths, respecting Vite's configured base. */
export function browserPathForRoute(path: string): string {
  return (import.meta.env.BASE_URL || "/").replace(/\/$/, "") + "/" + path.replace(/^\/+/, "");
}
