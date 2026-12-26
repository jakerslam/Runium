import { Cpu, Gem, Network, Sparkles } from "lucide-react";
import { VIBE_PROVIDER_CATALOG, type VibeProviderId } from "../runtime/vibeProviderContract";

const descriptions: Record<VibeProviderId, string> = {
  openai: "OpenAI hosted models", anthropic: "Claude models", google: "Gemini models",
  ollama: "Ollama Cloud models", openrouter: "Multiple model providers",
};
const icons = { openai: Sparkles, anthropic: Sparkles, google: Gem, ollama: Cpu, openrouter: Network };
export function ProviderDirectory() {
  return <section className="rn-provider-directory" aria-label="Connect AI">
    <h2>Connect AI</h2><p>Choose a provider for Vibe Code.</p>
    {(["openai", "anthropic", "google", "ollama", "openrouter"] as const).map(id => {
      const provider = VIBE_PROVIDER_CATALOG[id];
      const Icon = icons[provider.id];
      return <a key={provider.id} href={import.meta.env.BASE_URL + "workspace?connect=" + provider.id}>
        <span className="rn-provider-icon">{provider.id === "openai" || provider.id === "anthropic"
          ? <i aria-hidden="true" className={"rn-provider-brand is-" + provider.id}/>
          : <Icon size={19} aria-hidden="true"/>}</span>
        <span><strong>{provider.name}</strong><small>{descriptions[provider.id]}</small></span><span aria-hidden="true">›</span>
      </a>;
    })}
  </section>;
}
