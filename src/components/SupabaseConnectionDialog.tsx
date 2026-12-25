import { useState } from "react";
import { ExternalLink, Trash2, X } from "lucide-react";
import {
  saveSupabaseConnections,
  supabaseDashboardUrl,
  validateSupabasePublishableKey,
  validateSupabaseUrl,
  type SupabaseConnection,
} from "../runtime/supabaseConnections";

interface SupabaseConnectionDialogProps {
  connections: SupabaseConnection[];
  onChange: (next: SupabaseConnection[]) => void;
  onClose: () => void;
}

export function SupabaseConnectionDialog({ connections, onChange, onClose }: SupabaseConnectionDialogProps) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [testing, setTesting] = useState(false);

  const testConnection = async () => {
    setError("");
    setStatus("");
    const vUrl = validateSupabaseUrl(url);
    if (!vUrl.ok) { setError(vUrl.error); return; }
    const vKey = validateSupabasePublishableKey(key);
    if (!vKey.ok) { setError(vKey.error); return; }
    setTesting(true);
    try {
      const response = await fetch(`${vUrl.url}/auth/v1/health`, {
        headers: { apikey: vKey.key },
      });
      if (!response.ok) throw new Error(`Health check returned HTTP ${response.status}.`);
      setStatus("Connection reachable.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach Supabase project.");
    } finally {
      setTesting(false);
    }
  };

  const addConnection = () => {
    setError("");
    setStatus("");
    const vUrl = validateSupabaseUrl(url);
    if (!vUrl.ok) { setError(vUrl.error); return; }
    const vKey = validateSupabasePublishableKey(key);
    if (!vKey.ok) { setError(vKey.error); return; }
    const now = new Date().toISOString();
    const next: SupabaseConnection[] = [
      ...connections,
      {
        id: crypto.randomUUID(),
        name: name.trim() || vUrl.projectRef || "Supabase project",
        projectUrl: vUrl.url,
        publishableKey: vKey.key,
        createdAt: now,
        updatedAt: now,
      },
    ];
    saveSupabaseConnections(next);
    onChange(next);
    setName("");
    setUrl("");
    setKey("");
    setStatus("Saved locally (separate from project source files).");
  };

  const removeConnection = (id: string) => {
    const next = connections.filter((c) => c.id !== id);
    saveSupabaseConnections(next);
    onChange(next);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Manage Supabase connections"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        display: "grid",
        placeItems: "center",
        background: "rgba(0,0,0,0.55)",
        padding: 16,
      }}
    >
      <div
        style={{
          width: "min(520px, 100%)",
          borderRadius: 10,
          border: "1px solid var(--rn-border, #292929)",
          background: "var(--rn-surface, #1e1e1e)",
          color: "var(--rn-text, #e5e5e5)",
          padding: 18,
          display: "grid",
          gap: 12,
        }}
      >
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Supabase Connections</h2>
          <button type="button" aria-label="Close Supabase dialog" onClick={onClose} style={{ background: "transparent", border: 0, color: "inherit", cursor: "pointer" }}>
            <X size={16} />
          </button>
        </header>
        <p style={{ margin: 0, fontSize: 12, opacity: 0.75 }}>
          Only your project URL and publishable (or legacy anon) key are stored in this browser, separate from project source files. Secret and service_role keys are rejected.
        </p>

        {connections.length > 0 && (
          <div style={{ display: "grid", gap: 6 }}>
            {connections.map((conn) => (
              <div
                key={conn.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  padding: "8px 10px",
                  borderRadius: 6,
                  border: "1px solid var(--rn-border, #292929)",
                  fontSize: 12,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{conn.name}</div>
                  <div style={{ opacity: 0.7, overflow: "hidden", textOverflow: "ellipsis" }}>{conn.projectUrl}</div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <a href={supabaseDashboardUrl(conn.projectUrl)} target="_blank" rel="noreferrer" title="Open Supabase Dashboard" style={{ color: "inherit", display: "inline-flex" }}>
                    <ExternalLink size={14} />
                  </a>
                  <button type="button" aria-label={`Disconnect ${conn.name}`} onClick={() => removeConnection(conn.id)} style={{ background: "transparent", border: 0, color: "inherit", cursor: "pointer" }}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div style={{ display: "grid", gap: 8 }}>
          <input type="text" placeholder="Connection name (optional)" value={name} onChange={(e) => setName(e.target.value)} aria-label="Connection name" />
          <input type="url" placeholder="https://your-project.supabase.co" value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Supabase project URL" />
          <input type="password" placeholder="sb_publishable_… (or legacy anon JWT)" value={key} onChange={(e) => setKey(e.target.value)} aria-label="Supabase publishable key" />
        </div>

        {error && <p role="alert" style={{ margin: 0, fontSize: 12, color: "#f87171" }}>{error}</p>}
        {status && <p role="status" style={{ margin: 0, fontSize: 12, color: "#4ade80" }}>{status}</p>}

        <footer style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button type="button" onClick={() => void testConnection()} disabled={testing}>
            {testing ? "Testing…" : "Test connection"}
          </button>
          <button type="button" onClick={addConnection}>Connect</button>
        </footer>
      </div>
    </div>
  );
}
