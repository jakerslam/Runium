export const VIBE_PROVIDER_CATALOG = {
  openai: {
    id: "openai",
    name: "OpenAI",
    keyLabel: "OpenAI API key",
    keyPlaceholder: "sk-…",
    endpointLabel: "OpenAI API",
    supportsStreaming: true,
    contextModality: "text-only",
  },
  ollama: {
    id: "ollama",
    name: "Ollama Cloud",
    keyLabel: "Ollama API key",
    keyPlaceholder: "Paste your Ollama Cloud key",
    endpointLabel: "ollama.com",
    supportsStreaming: true,
    contextModality: "text-only",
  },
  google: {
    id: "google",
    name: "Google Gemini",
    keyLabel: "Google AI Studio API key",
    keyPlaceholder: "Paste your Gemini API key",
    endpointLabel: "Google AI Studio",
    supportsStreaming: true,
    contextModality: "text-only",
  },
  anthropic: {
    id: "anthropic", name: "Anthropic", keyLabel: "Anthropic API key",
    keyPlaceholder: "Paste your Claude API key", endpointLabel: "Claude API",
    supportsStreaming: true, contextModality: "text-only",
  },
  openrouter: {
    id: "openrouter", name: "OpenRouter", keyLabel: "OpenRouter API key",
    keyPlaceholder: "Paste your OpenRouter key", endpointLabel: "OpenRouter",
    supportsStreaming: true, contextModality: "text-only",
  },
} as const;

export type VibeProviderId = keyof typeof VIBE_PROVIDER_CATALOG;
// These describe Runium's current adapter, not all capabilities of a provider's models.
export const VIBE_ADAPTER_CAPABILITIES = {
  streaming: true,
  nativeToolCalling: false,
  structuredOutput: false,
  contextModality: "text-only",
  modelContextLimit: "unknown",
} as const;
export type VibeProviderModel = { id: string; name: string };
export type VibeTokenUsage = { inputTokens?: number; outputTokens?: number; totalTokens?: number };

export function isVibeProviderId(value: unknown): value is VibeProviderId {
  return typeof value === "string" && Object.hasOwn(VIBE_PROVIDER_CATALOG, value);
}
