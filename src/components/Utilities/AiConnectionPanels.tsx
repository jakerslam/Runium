import { OmniRouteUsage } from "./OmniRouteUsage";
import { useState } from "react";
import { BookOpen, Clipboard, Eye, EyeOff, Folder, LockKeyhole, Plug } from "lucide-react";
import { modes, registry, type ConnectionMode } from "../../../mcp/registry.mjs";
import { describeVibeModel, VIBE_PROVIDER_CATALOG, type VibeProviderId } from "../../runtime/vibeProviderContract";
import { AiBrandMark } from "./AiBrandMark";
import { RuniumSelect } from "./RuniumSelect";
import { type VibeConnections } from "./useVibeConnections";

export type ConnectionKind = "local" | "model" | "agent" | "tools" | "omniroute";
export type AgentChoice = "Codex" | "Claude Code" | "Cursor" | "Antigravity" | "Other MCP";
export const permissionLabels: Record<ConnectionMode, string> = {
  read: "Read only", review: "Review changes", edit: "Workspace editing", development: "Development session",
};
export const permissionDescriptions: Record<ConnectionMode, string> = {
  read: "Agents can inspect safe files, diagnostics and project status.",
  review: "Propose edits for approval in Runium.",
  edit: "Apply revision checked edits. Destructive actions still need approval.",
  development: "Edit and run supported browser builds and tests. Restoration still needs approval.",
};

export function AgentSelector({ value, onChange }: { value: AgentChoice; onChange(value: AgentChoice): void }) {
  return <div className="rn-ai-agents" role="group" aria-label="Choose your agent">
    {(["Codex", "Claude Code", "Cursor", "Antigravity", "Other MCP"] as const).map(name =>
      <button key={name} type="button" aria-pressed={value === name} onClick={() => onChange(name)}>
        {name === "Other MCP" ? <Plug size={21} aria-hidden="true"/> : name === "Cursor" ? <AiBrandMark brand="cursor"/> : name === "Antigravity" ? <AiBrandMark brand="antigravity"/> : name === "Codex" ? <AiBrandMark brand="codex"/> :
          <span aria-hidden="true" className="rn-ai-brand-mark is-claude"/>}
        <span>{name}</span>
      </button>)}
  </div>;
}

export function WorkspaceAccess({ projectName, mode, onChange, locked }: {
  projectName: string; mode: ConnectionMode; onChange(mode: ConnectionMode): void; locked: boolean;
}) {
  const tools = Object.entries(registry).filter(([, tool]) => tool.modes.includes(mode));
  return <section className="rn-ai-access">
    <h3>Workspace access</h3>
    <div className="rn-ai-project"><Folder size={17} aria-hidden="true"/><strong>{projectName}</strong><LockKeyhole size={14} aria-label="Project scoped"/></div>
    <label className="rn-ai-label">Permission level
      <RuniumSelect aria-label="Project permissions" value={mode} disabled={locked} onChange={event => onChange(event.target.value as ConnectionMode)}>
        {modes.map(item => <option key={item} value={item}>{permissionLabels[item]}</option>)}
      </RuniumSelect>
    </label>
    <p>{permissionDescriptions[mode]}</p>
    <details><summary>View capabilities</summary>
      <p>Access is limited to this project. It does not grant host filesystem or shell access. Destructive actions and checkpoint restoration require approval.</p>
      <ul>{tools.map(([name, tool]) => <li key={name}><strong>{name}</strong> · {tool.description}</li>)}</ul>
    </details>
  </section>;
}

export function SetupGuide({ agent }: { agent: AgentChoice }) {
  const [platform, setPlatform] = useState<"unix" | "windows">(() => /Win/i.test(navigator.platform) ? "windows" : "unix");
  const [path, setPath] = useState("");
  const [copied, setCopied] = useState("");
  const quote = (value: string) => platform === "windows" ? "'" + value.replace(/'/g, "''") + "'" : "'" + value.replace(/'/g, "'\\''") + "'";
  const artifact = path.trim() || (platform === "windows" ? ".\\runium-local-mcp-0.8.0.tgz" : "./runium-local-mcp-0.8.0.tgz");
  const commands = [
    ["Install local package", "npm install --global " + quote(artifact)],
    ["Verify installation", "runium-mcp doctor"],
    ["Start companion", "runium-mcp start"],
    ["Manual fallback pairing code", "runium-mcp pair"],
  ];
  const agentCommand = agent === "Codex" ? "codex mcp add runium -- runium-mcp stdio"
    : agent === "Claude Code" ? "claude mcp add --transport stdio runium -- runium-mcp stdio"
    : agent === "Cursor" || agent === "Antigravity" ? JSON.stringify({ mcpServers: { runium: { command: "runium-mcp", args: ["stdio"] } } }, null, 2)
    : JSON.stringify({ command: "runium-mcp", args: ["stdio"] }, null, 2);
  const copy = async (command: string) => {
    try { await navigator.clipboard.writeText(command); setCopied("Command copied."); }
    catch { setCopied("Select the command text and copy it manually."); }
  };
  const block = ([label, command]: string[]) => <div className="rn-ai-command" key={label}>
    <div><span>{label}</span><button type="button" aria-label={"Copy " + label} onClick={() => void copy(command)}><Clipboard size={14}/> Copy</button></div>
    <pre tabIndex={0}>{command}</pre>
  </div>;
  return <details className="rn-ai-guide">
    <summary><BookOpen size={15}/> Set up the companion</summary>
    <div className="rn-ai-guide-body">
      <label className="rn-ai-label">Terminal platform
        <RuniumSelect value={platform} onChange={event => setPlatform(event.target.value as "unix" | "windows")}>
          <option value="unix">macOS or Linux</option><option value="windows">Windows PowerShell</option>
        </RuniumSelect>
      </label>
      <h4>1. Install</h4>
      <p>Use Node 24 or later and download the <a href="https://github.com/jakerslam/Runium/raw/main/mcp/package/releases/runium-local-mcp-0.8.0.tgz">private companion package</a>. Run the command from its download folder, or enter its path.</p>
      <label className="rn-ai-label">Package path (optional)
        <input value={path} onChange={event => setPath(event.target.value)} placeholder={artifact}/>
      </label>
      {commands.slice(0, 2).map(block)}
      <h4>2. Configure {agent}</h4>
      <p>{agent === "Antigravity" ? "Merge the server entry below into ~/.gemini/config/mcp_config.json or your workspace’s .agents/mcp_config.json. Preserve existing entries, then enable the server in Antigravity." : agent === "Cursor" ? "Merge the server entry below into ~/.cursor/mcp.json or your project’s .cursor/mcp.json. Preserve existing entries, then enable the server in Cursor." : agent === "Other MCP" ? "Add a local stdio server named runium in your client’s configuration. Use these command and argument values." : "Run this command in your terminal to add the server to your client."}</p>
      {(agent === "Codex" || agent === "Claude Code") && <><p>For guided setup, preview detected clients, then approve changes in your terminal.</p>{block(["Preview setup", "runium-mcp setup"])}{block(["Approve setup", "runium-mcp setup --apply"])}</>}
      {block([agent === "Other MCP" ? "Stdio server settings" : "Configure " + agent, agentCommand])}
      <h4>3. Start and pair</h4>
      <p>Keep the first terminal running. Connect in Runium and approve the request in the terminal. If local approval is unavailable, generate a code in a second terminal and use Manual pairing.</p>
      {commands.slice(2).map(block)}
      <details><summary>Troubleshooting and removal</summary>
        <p>Check Node and the package path with the verification command. If pairing expires, generate a new code. Allow local network access if your browser asks.</p>
        {block(["Remove local package", "npm uninstall --global runium-local-mcp"])}
        {(agent === "Codex" || agent === "Claude Code") && block(["Remove client entry", agent === "Codex" ? "codex mcp remove runium" : "claude mcp remove runium"])}
      </details>
      <p role="status">{copied}</p>
    </div>
  </details>;
}

export function ProviderPanel({ connection: c, onDone, freeAiAvailable }: { connection: VibeConnections; onDone(): void; freeAiAvailable: boolean }) {
  const [showKey, setShowKey] = useState(false);
  const help: Record<VibeProviderId, string> = {
    freeai: "https://www.freeai.com/settings/api", omniroute: "", openai: "https://platform.openai.com/api-keys", google: "https://aistudio.google.com/apikey",
    ollama: "https://ollama.com/settings/keys", anthropic: "https://console.anthropic.com/settings/keys",
    openrouter: "https://openrouter.ai/settings/keys", "openrouter-free": "https://openrouter.ai/settings/keys", groq: "https://console.groq.com/keys",
  };
  if (c.provider === "freeai" && !freeAiAvailable) return <section className="rn-ai-panel-content">
    <p role="status">FreeAI personal connections are awaiting provider authorization.</p>
    <a href="https://www.freeai.com/docs" target="_blank" rel="noreferrer">Read FreeAI documentation ↗</a>
  </section>;
  if (c.provider === "omniroute" && !c.connected) return <section className="rn-ai-panel-content">
    <p>Connect your Runium account to available free routing policies. Provider credentials stay on the server.</p>
    <button type="button" className="rn-ai-primary" disabled={c.connectionBusy} onClick={() => void c.connectOmniRoute()}>
      {c.connectionBusy ? "Connecting…" : "Connect Runium account"}
    </button>
    {c.connectionError && <p role="alert">{c.connectionError}</p>}
  </section>;
  return <section className="rn-ai-panel-content">
    {c.connected ? <>
      <label className="rn-ai-label">Model
        <RuniumSelect aria-label="Select model" value={c.model} disabled={c.connectionBusy} onChange={event => c.setModel(event.target.value)}>
          {c.providerModels.map(model => <option key={model.id} value={model.id}>{model.name}</option>)}
        </RuniumSelect>
      </label>
      {(() => {
        const model = c.providerModels.find(item => item.id === c.model);
        const details = model ? describeVibeModel(model) : [];
        return details.length > 0 && <p>{details.join(" · ")}. Runium currently uses text streaming only.</p>;
      })()}
      <p role="status">{c.provider === "omniroute" ? "Authenticated routing policies available." : `Key verified. Model inference has ${c.modelVerified ? "been tested" : "not been tested"}.`}</p>
      <button type="button" className="rn-ai-primary" onClick={() => { c.useApi(); onDone(); }}>Use model</button>
      {c.provider === "omniroute" && <details><summary>View usage and limits</summary><OmniRouteUsage /></details>}
      <details><summary>Connection management</summary><div className="rn-ai-inline">
        {c.provider !== "omniroute" && <button type="button" disabled={c.connectionBusy} onClick={() => void c.testSelectedModel()}>{c.provider === "freeai" ? "Test free coding route" : "Test model · may incur charges"}</button>}
        <button type="button" disabled={c.connectionBusy} onClick={c.clearProvider}>Disconnect</button>
      </div></details>
    </> : <>
      {(c.provider === "openrouter" || c.provider === "openrouter-free") && <>
        <button type="button" className="rn-ai-primary" disabled={c.connectionBusy} onClick={() => void c.connectOpenRouterAccount()}>Connect with OpenRouter</button>
        <p>Authorize a personal API key in OpenRouter, or paste one below.</p>
      </>}
      {c.provider === "freeai" && <>
        <p>Sign in to FreeAI, create a personal token in Settings → API, then paste it below. The coding route is listed as free. Model availability and quota can change.</p>
        <p>FreeAI and its model providers receive your inputs. Some providers may train on them. Check the <a href="https://www.freeai.com/privacy" target="_blank" rel="noreferrer">privacy policy</a> before sending source.</p>
      </>}
      {c.provider === "openrouter-free" && <p>Only free OpenRouter models are requested. Availability and limits depend on your account. Requests may be sent to third party model providers.</p>}
      {c.provider === "groq" && <p>Groq offers a developer tier with account limits. Check your account plan before inference; this connection can use paid capacity.</p>}
      {c.provider === "google" && <p>Gemini free tier availability depends on your project and region. Free tier data may be used to improve Google products. Paid projects can incur charges.</p>}
      <label className="rn-ai-label" htmlFor="rn-ai-api-key">API key</label>
      <div className="rn-ai-secret">
        <input id="rn-ai-api-key" type={showKey ? "text" : "password"} autoComplete="new-password" spellCheck={false}
          value={c.apiKey} disabled={c.connectionBusy} onChange={event => c.setProviderKey(event.target.value)} placeholder="Paste your API key"/>
        <button type="button" aria-label={showKey ? "Hide API key" : "Show API key"} onClick={() => setShowKey(!showKey)}>{showKey ? <EyeOff size={17}/> : <Eye size={17}/>}</button>
      </div>
      {c.provider === "freeai" && <a href="https://www.freeai.com/" target="_blank" rel="noreferrer">Open FreeAI to sign in ↗ </a>}
      <a href={help[c.provider]} target="_blank" rel="noreferrer">Get an API key ↗</a>
      <p>Key is held in this tab and sent to Runium for requests. {c.provider === "freeai" ? "Only the documented free coding route is requested." : c.provider === "openrouter-free" ? "Free model routing is enforced." : "Provider charges may apply."}</p>
      <button type="button" className="rn-ai-primary" disabled={c.connectionBusy || !c.apiKey.trim()} onClick={() => void c.loadProviderModels()}>
        {c.connectionBusy ? "Connecting…" : "Connect"}
      </button>
    </>}
    <details><summary>Connection details and limitations</summary>
      <p>Requests pass through Runium to {VIBE_PROVIDER_CATALOG[c.provider].endpointLabel}. This adapter supports text streaming. Native tool calls and structured output are unavailable.</p>
      <p>Connecting verifies model discovery. Testing inference sends a request and may incur charges.</p>
    </details>
    {c.connectionError && <p className="rn-ai-error" role="alert">{c.connectionError}</p>}
    {c.connectionNotice && <p role="status">{c.connectionNotice}</p>}
  </section>;
}
