import { useState, useSyncExternalStore } from "react";
import { callMcpTool, connectMcpTools, disconnectMcpTools, getTools, parseMcpConfiguration, queueToolResult, refreshMcpTools, subscribeTools } from "../../runtime/runiumMcpTools";

export function McpToolPanel({ projectId }: { projectId: string }) {
  const connections = useSyncExternalStore(subscribeTools, getTools).filter(c => c.projectId === projectId);
  const [url, setUrl] = useState("");
  const [token, setToken] = useState("");
  const [config, setConfig] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState<{ id: string; name: string } | null>(null);
  const [args, setArgs] = useState("{}");
  const [result, setResult] = useState("");
  const [confirm, setConfirm] = useState(false);
  const selectedConnection = connections.find(c => c.id === selected?.id);
  const selectedTool = selectedConnection?.tools.find(t => t.name === selected?.name);
  const connect = async () => {
    setBusy(true); setMessage("");
    try { await connectMcpTools(projectId, url, token); setToken(""); setUrl(""); setMessage("Server connected."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Connection failed."); }
    finally { setBusy(false); }
  };
  const run = async () => {
    if (!selected) return;
    setConfirm(false); setBusy(true); setResult(""); setMessage("");
    try {
      const parsed: unknown = JSON.parse(args);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Arguments must be a JSON object.");
      setResult(await callMcpTool(selected.id, selected.name, parsed as Record<string, unknown>));
    } catch { setMessage("Tool failed. Check the arguments and server connection."); }
    finally { setBusy(false); }
  };
  return <section className="rn-ai-panel-content">
    <h3>External MCP tools</h3>
    <p>Connect a trusted Streamable HTTP server to this project. Tool calls require your approval.</p>
    {connections.map(c => <article className="rn-mcp-tool-card" key={c.id}>
      <strong>{c.name}</strong><small>{c.endpoint} · {c.healthy ? "Last check succeeded" : "Unavailable"} · {c.tools.length} tools</small>
      <button type="button" disabled={busy} onClick={async () => {
        setBusy(true); setMessage("");
        try { await refreshMcpTools(c.id); setMessage("Tool list refreshed."); }
        catch (e) { setMessage(e instanceof Error ? e.message : "Refresh failed."); }
        finally { setBusy(false); }
      }}>Refresh tools</button>
      <button type="button" disabled={busy} onClick={() => { if (selected?.id === c.id) { setSelected(null); setResult(""); } void disconnectMcpTools(c.id); }}>Disconnect</button>
      {c.tools.map(tool => <button type="button" key={tool.name} onClick={() => { setSelected({ id: c.id, name: tool.name }); setArgs("{}"); setResult(""); setConfirm(false); }}>{tool.name}</button>)}
    </article>)}
    {selected && selectedConnection && selectedTool && <div className="rn-mcp-tool-card">
      <strong>Run {selected.name}</strong>
      <p>{selectedTool.description || "No description provided."}</p>
      <details><summary>Input schema</summary><pre>{JSON.stringify(selectedTool.inputSchema, null, 2)}</pre></details>
      <label className="rn-ai-label">Arguments (JSON)<textarea value={args} onChange={e => { setArgs(e.target.value); setConfirm(false); }} /></label>
      {confirm ? <div role="group" aria-label="Review tool call">
        <strong>Review external operation</strong>
        <p>Server: {selectedConnection.name} · {selectedConnection.endpoint}</p>
        <p>Tool: {selected.name} · Project: {projectId}</p>
        <p>{selectedTool.annotations?.readOnlyHint === true
          ? "Server reports this tool is read-only. This hint is not verified."
          : "This tool may change data on the external server."}</p>
        <pre>{args}</pre>
        <button type="button" disabled={busy} onClick={() => void run()}>Approve and run</button><button type="button" onClick={() => setConfirm(false)}>Cancel</button>
      </div>
        : <button type="button" disabled={busy} onClick={() => setConfirm(true)}>Review tool call</button>}
      {result && <><pre tabIndex={0}>{result}</pre><button type="button" onClick={() => {
        queueToolResult(projectId, `${selectedConnection.name} / ${selected.name}`, result);
        setMessage("Result added to the Vibe Code draft.");
      }}>Add result to Vibe draft</button></>}
    </div>}
    <button type="button" onClick={() => { setUrl("https://api.githubcopilot.com/mcp/"); setMessage("GitHub requires a suitable token. Review the endpoint before connecting."); }}>Use GitHub MCP template</button>
    <label className="rn-ai-label">Server URL<input type="url" placeholder="https://example.com/mcp" value={url} onChange={e => setUrl(e.target.value)}/></label>
    <label className="rn-ai-label">Bearer token (optional)<input type="password" autoComplete="new-password" value={token} onChange={e => setToken(e.target.value)}/></label>
    <p>Credentials stay in this tab. The server must allow browser requests. OAuth and local commands are not supported here.</p>
    <button type="button" disabled={busy || !url.trim()} onClick={() => void connect()}>{busy ? "Working…" : "Connect server"}</button>
    <details><summary>Import HTTP configuration</summary>
      <textarea aria-label="MCP configuration JSON" value={config} onChange={e => setConfig(e.target.value)} placeholder='{"mcpServers":{"example":{"url":"https://example.com/mcp"}}}'/>
      <button type="button" onClick={() => { try { setUrl(parseMcpConfiguration(config)); setConfig(""); setMessage("URL imported. Review it before connecting."); } catch (e) { setMessage(e instanceof Error ? e.message : "Invalid configuration."); } }}>Review configuration</button>
    </details>
    {message && <p role="status">{message}</p>}
  </section>;
}
