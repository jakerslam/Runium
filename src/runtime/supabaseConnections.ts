export interface SupabaseConnection {
  id: string;
  name: string;
  projectUrl: string;
  publishableKey: string;
  createdAt: string;
  updatedAt: string;
}

const CONNECTIONS_KEY = "runium.supabase.connections.v1";
const ASSOCIATIONS_KEY = "runium.supabase.project-associations.v1";

export function validateSupabaseUrl(raw: string): { ok: true; url: string; projectRef: string | null } | { ok: false; error: string } {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return { ok: false, error: "Supabase project URL is required." };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: "Enter a valid URL (e.g. https://xyz.supabase.co)." };
  }
  const isLocal = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (parsed.protocol !== "https:" && !(isLocal && parsed.protocol === "http:")) {
    return { ok: false, error: "Project URL must use https:// (http:// is allowed only for localhost)." };
  }
  const match = parsed.hostname.match(/^([a-z0-9-]+)\.supabase\.co$/i);
  return { ok: true, url: `${parsed.protocol}//${parsed.host}`, projectRef: match ? match[1] : null };
}

export function validateSupabasePublishableKey(raw: string): { ok: true; key: string; kind: "publishable" | "legacy-anon" } | { ok: false; error: string } {
  const key = raw.trim();
  if (!key) return { ok: false, error: "Publishable (or legacy anon) API key is required." };
  if (/^postgres(ql)?:\/\//i.test(key)) {
    return { ok: false, error: "Database connection strings and passwords cannot be used in browser connections." };
  }
  if (/^sb_secret_/i.test(key)) {
    return { ok: false, error: "Secret keys (sb_secret_…) grant administrative access and cannot be stored in browser connections. Use a publishable key instead." };
  }
  if (/^sb_publishable_/i.test(key)) {
    return { ok: true, key, kind: "publishable" };
  }
  // Check legacy JWT role claim without verifying signature (client-side guardrail only).
  const parts = key.split(".");
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"))) as { role?: string };
      if (payload.role === "service_role") {
        return { ok: false, error: "service_role keys grant administrative access and cannot be stored in browser connections. Use a publishable or anon key instead." };
      }
      if (payload.role === "anon") {
        return { ok: true, key, kind: "legacy-anon" };
      }
    } catch {
      return { ok: false, error: "Key looks like a malformed JWT." };
    }
  }
  return { ok: false, error: "Expected a Supabase publishable key (sb_publishable_…) or legacy anon JWT key." };
}

export function supabaseDashboardUrl(projectUrl: string): string {
  const validated = validateSupabaseUrl(projectUrl);
  if (validated.ok && validated.projectRef) {
    return `https://supabase.com/dashboard/project/${validated.projectRef}`;
  }
  return "https://supabase.com/dashboard";
}

export function loadSupabaseConnections(): SupabaseConnection[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(CONNECTIONS_KEY) ?? "[]") as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is SupabaseConnection =>
          Boolean(item && typeof item === "object" && typeof (item as SupabaseConnection).id === "string" && typeof (item as SupabaseConnection).projectUrl === "string"))
      : [];
  } catch {
    return [];
  }
}

export function saveSupabaseConnections(connections: SupabaseConnection[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(CONNECTIONS_KEY, JSON.stringify(connections));
}

export function loadProjectSupabaseAssociations(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const parsed = JSON.parse(localStorage.getItem(ASSOCIATIONS_KEY) ?? "{}") as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function setProjectSupabaseConnection(projectId: string, connectionId: string | null): Record<string, string> {
  const next = { ...loadProjectSupabaseAssociations() };
  if (connectionId) next[projectId] = connectionId;
  else delete next[projectId];
  if (typeof window !== "undefined") localStorage.setItem(ASSOCIATIONS_KEY, JSON.stringify(next));
  return next;
}
