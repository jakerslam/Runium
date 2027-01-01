import { Bot, ChevronRight, Laptop, Plug, Server, Sparkles, Terminal } from "lucide-react";
import { VIBE_PROVIDER_CATALOG, type VibeProviderId } from "../../runtime/vibeProviderContract";
import { AiBrandMark } from "./AiBrandMark";
import { RuniumSelect } from "./RuniumSelect";
import type { ConnectionKind } from "./AiConnectionPanels";
import type { VibeConnections } from "./useVibeConnections";

const categories = [
  ["omniroute", "OmniRoute", "Connect your account to free routing policies", Plug],
  ["model", "AI models", "Connect a hosted AI provider", Sparkles],
  ["local", "Local models", "Run models on your computer", Laptop],
  ["agent", "External coding agents", "Connect Codex, Claude Code, Cursor or Antigravity", Terminal],
  ["tools", "MCP tools", "Use tools from a configured MCP server", Server],
] as const;

export function ConnectionCategories({ onSelect, omniRouteAvailable }: { onSelect(kind: ConnectionKind): void; omniRouteAvailable: boolean }) {
  return <div className="rn-connect-list">{categories.filter(([id]) => id !== "omniroute" || omniRouteAvailable).map(([id, name, description, Icon]) =>
    <button key={id} type="button" className="rn-connect-row" onClick={() => onSelect(id)}>
      <Icon size={21} aria-hidden="true"/><span><strong>{name}</strong><small>{description}</small></span><ChevronRight size={17} aria-hidden="true"/>
    </button>)}</div>;
}

export function GeminiMark() {
  return <AiBrandMark brand="google" />;
}

export function ProviderPicker({ connection, onSelect, onUse }: {
  connection: VibeConnections; onSelect(id: VibeProviderId): void; onUse(id: VibeProviderId, model: string): void;
}) {
  const configured = [...new Set(connection.configuredModels.map(item => item.provider))];
  return <>
    {configured.length > 0 && <section className="rn-connect-existing"><h3>Connected providers</h3>
      {configured.map(id => <button key={id} type="button" className="rn-connect-row" onClick={() => onSelect(id)}>
        {id === "google" || id === "ollama" || id === "openrouter" ? <AiBrandMark brand={id} /> : <Plug size={19}/>}<span><strong>{VIBE_PROVIDER_CATALOG[id].name}</strong><small>{id === "omniroute" ? "Account connected · Choose a policy" : "Key verified · Choose a model"}</small></span><ChevronRight size={16}/>
      </button>)}
      {configured.length > 0 && <label className="rn-ai-label">Available models
        <RuniumSelect aria-label="Select a connected model" value="" onChange={event => {
          const item = connection.configuredModels.find(model => model.provider + ":" + model.id === event.target.value);
          if (item) onUse(item.provider, item.id);
        }}><option value="" disabled>Choose a model</option>{connection.configuredModels.map(item =>
          <option key={item.provider + ":" + item.id} value={item.provider + ":" + item.id}>{VIBE_PROVIDER_CATALOG[item.provider].name} · {item.name}</option>)}</RuniumSelect>
      </label>}
    </section>}
    <section className="rn-connect-provider-section"><h3>Free AI options</h3>
      <p>Connect a personal provider to expand available capacity.</p>
      <button type="button" className="rn-connect-row" onClick={() => onSelect("openrouter-free")}>
        <AiBrandMark brand="openrouter"/><span><strong>OpenRouter Free</strong><small>Connect with OpenRouter or use an API key · free models only</small></span><ChevronRight size={16}/>
      </button>
      <button type="button" className="rn-connect-row" onClick={() => onSelect("groq")}>
        <Plug size={19}/><span><strong>Groq</strong><small>Developer tier available · check account billing</small></span><ChevronRight size={16}/>
      </button>
      <button type="button" className="rn-connect-row" onClick={() => onSelect("google")}>
        <AiBrandMark brand="google"/><span><strong>Google Gemini</strong><small>Free tier in eligible projects · check data terms</small></span><ChevronRight size={16}/>
      </button>
    </section>
    <section className="rn-connect-provider-section"><h3>{configured.length ? "Other providers" : "Choose a provider"}</h3>
      <div className="rn-connect-grid">{(Object.keys(VIBE_PROVIDER_CATALOG) as VibeProviderId[]).filter(id => id !== "omniroute" && id !== "openrouter-free" && id !== "groq" && id !== "google" && !configured.includes(id)).map(id => {

        return <button type="button" key={id} onClick={() => onSelect(id)}>
          {id === "google" || id === "ollama" || id === "openrouter" ? <AiBrandMark brand={id} /> : id === "openai" || id === "anthropic" ? <span aria-hidden="true" className={"rn-ai-brand-mark " + (id === "openai" ? "is-codex" : "is-claude")}/> : <Bot size={23} aria-hidden="true"/>}
          <strong>{VIBE_PROVIDER_CATALOG[id].name}</strong>
        </button>;
      })}</div>
    </section>
  </>;
}
