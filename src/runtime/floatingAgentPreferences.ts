export type FloatingAgentPreferences = { enabled: boolean; width: number; height: number; right: number; bottom: number };
const key = "runium:floating-agent:v1";
export const defaultFloatingAgentPreferences: FloatingAgentPreferences = { enabled: true, width: 400, height: 560, right: 20, bottom: 20 };
export function readFloatingAgentPreferences(): FloatingAgentPreferences {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "{}") as Partial<FloatingAgentPreferences>;
    const number = (n: unknown, fallback: number, min: number, max: number) =>
      typeof n === "number" && Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
    return { enabled: typeof value.enabled === "boolean" ? value.enabled : true,
      width: number(value.width, 400, 320, 900), height: number(value.height, 560, 320, 1000),
      right: number(value.right, 20, 0, 2000), bottom: number(value.bottom, 20, 0, 2000) };
  } catch { return defaultFloatingAgentPreferences; }
}
export function saveFloatingAgentPreferences(value: FloatingAgentPreferences) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Preferences are optional. */ }
  window.dispatchEvent(new Event("runium-floating-agent-preferences"));
}
