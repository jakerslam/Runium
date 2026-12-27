import { useState, useSyncExternalStore } from "react";
import { ChevronRight, FileJson, Server } from "lucide-react";
import { canTrustMcpTool, isMcpToolTrusted, trustMcpTool } from "../../runtime/codeModeMcp";
import { GithubMark } from "./GithubMark";
import { callMcpTool, connectMcpTools, disconnectMcpTools, getTools, McpToolResponseError, parseMcpConfiguration, queueToolResult, refreshMcpTools, subscribeTools } from "../../runtime/runiumMcpTools";

export function McpToolPanel({ projectId }: { projectId: string }) {
  const connections = useSyncExternalStore(subscribeTools, getTools).filter(c => c.projectId === projectId);
  const [stage, setStage] = useState<"picker" | "github" | "custom" | "import">("picker");
  const [url, setUrl] = useState("");
  const [token, setToken] = useState("");
  const [config, setConfig] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState<{ id: string; name: string } | null>(null);
  const [args, setArgs] = useState("{}");
  const [result, setResult] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [, refreshTrust] = useState(0);
  const selectedConnection = connections.find(c => c.id === selected?.id);
  const selectedTool = selectedConnection?.tools.find(t => t.name === selected?.name);
  const connect = async () => {
    setBusy(true); setMessage("");
    try { await connectMcpTools(projectId, url, token); setToken(""); setUrl(""); setMessage("Server connected."); setStage("picker"); }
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
    } catch (error) {
      setMessage(error instanceof McpToolResponseError
        ? "The server reported a tool error. Check the arguments or repository and try again.\n" + error.message
        : "Tool failed. Check the arguments and server connection.");
    }
    finally { setBusy(false); }
  };
  return <section className="rn-ai-panel-content">
    {stage === "picker" ? <>
      {connections.length > 0 && <h3>Connected tools</h3>}
      {connections.map(c => <article className="rn-mcp-tool-card" key={c.id}>
        <strong>{c.name}</strong><small>{c.healthy ? "Connected" : "Needs attention"} · {c.tools.length} tools{c.version ? " · v" + c.version : ""}</small>
        <div className="rn-ai-inline">
          <button type="button" disabled={busy} onClick={async () => {
            setBusy(true); setMessage("");
            try { await refreshMcpTools(c.id); setMessage("Tool list refreshed."); }
            catch (e) { setMessage(e instanceof Error ? e.message : "Refresh failed."); }
            finally { setBusy(false); }
          }}>Refresh tools</button>
          <button type="button" disabled={busy} onClick={() => { if (selected?.id === c.id) { setSelected(null); setResult(""); } void disconnectMcpTools(c.id); }}>Disconnect</button>
        </div>
        <details><summary>Available tools</summary><div className="rn-ai-inline">
          {c.tools.map(tool => <button type="button" key={tool.name} onClick={() => { setSelected({ id: c.id, name: tool.name }); setArgs("{}"); setResult(""); setConfirm(false); }}>{tool.name}</button>)}
        </div></details>
      </article>)}
      <h3>Connect tools</h3>
      {([["github", "GitHub", "Repository tools", GithubMark], ["custom", "Custom MCP server", "Connect using a server URL", Server],
        ["import", "Import configuration", "Use an existing MCP configuration", FileJson]] as const).map(([id, name, description, Icon]) =>
        <button className="rn-connect-row" type="button" key={id} onClick={() => {
          setStage(id); setMessage(""); setUrl(id === "github" ? "https://api.githubcopilot.com/mcp/" : ""); setToken("");
        }}><Icon size={20}/><span><strong>{name}</strong><small>{description}</small></span><ChevronRight size={16}/></button>)}
    </> : <>
      <button type="button" className="rn-ai-secondary" onClick={() => { setStage("picker"); setMessage(""); setToken(""); }}>← Tool integrations</button>
      <h3>{stage === "github" ? "Connect GitHub" : stage === "custom" ? "Custom MCP server" : "Import configuration"}</h3>
      {stage === "import" ? <>
        <label className="rn-ai-label">HTTP server configuration<textarea aria-label="MCP configuration JSON" value={config} onChange={e => setConfig(e.target.value)} placeholder='{"mcpServers":{"example":{"url":"https://example.com/mcp"}}}'/></label>
        <button type="button" className="rn-ai-primary" disabled={!config.trim()} onClick={() => {
          try { setUrl(parseMcpConfiguration(config)); setConfig(""); setStage("custom"); setMessage("URL imported. Review before connecting."); }
          catch (e) { setMessage(e instanceof Error ? e.message : "Invalid configuration."); }
        }}>Review configuration</button>
      </> : <>
        {stage === "github" ? <p>Connect the GitHub Copilot MCP server using a GitHub token with the required repository access.</p> :
          <label className="rn-ai-label">Server URL<input type="url" placeholder="https://example.com/mcp" value={url} onChange={e => setUrl(e.target.value)}/></label>}
        <label className="rn-ai-label">{stage === "github" ? "GitHub token" : "Bearer token (optional)"}
          <input type="password" autoComplete="new-password" value={token} onChange={e => setToken(e.target.value)}/></label>
        <p>Credentials stay in this tab. The server must allow browser requests. Tool calls require approval.</p>
        <details><summary>Connection details</summary><p>{url || "Enter a public HTTPS endpoint."} · Streamable HTTP. OAuth and local commands are not supported here.</p></details>
        <button type="button" className="rn-ai-primary" disabled={busy || !url.trim() || (stage === "github" && !token.trim())} onClick={() => void connect()}>{busy ? "Connecting…" : "Connect"}</button>
      </>}
    </>}
    {selected && selectedConnection && selectedTool && <div className="rn-mcp-tool-card">
      {canTrustMcpTool(projectId, selected.id, selected.name) && <label className="rn-ai-label">
        <input type="checkbox" checked={isMcpToolTrusted(projectId, selected.id, selected.name)} onChange={event => {
          trustMcpTool(projectId, selected.id, selected.name, event.target.checked); refreshTrust(n => n + 1);
        }}/> Trust this tool for experimental Code Mode
      </label>}
      {canTrustMcpTool(projectId, selected.id, selected.name) && <p>Only enable for a trusted server and tool. Read-only annotations are supplied by the server and cannot be independently verified.</p>}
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
    {message && <p role="status">{message}</p>}
  </section>;
}
