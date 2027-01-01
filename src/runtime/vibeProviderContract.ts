export const VIBE_PROVIDER_CATALOG = {
  omniroute: { id: "omniroute", name: "OmniRoute", keyLabel: "Runium account", keyPlaceholder: "", endpointLabel: "OmniRoute", supportsStreaming: true, contextModality: "text-only" },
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
  freeai: { id: "freeai", name: "FreeAI.com", keyLabel: "FreeAI API token", keyPlaceholder: "Paste your FreeAI token", endpointLabel: "FreeAI.com", supportsStreaming: true, contextModality: "text-only" },
  "openrouter-free": { id: "openrouter-free", name: "OpenRouter Free", keyLabel: "OpenRouter API key", keyPlaceholder: "Paste your OpenRouter key", endpointLabel: "OpenRouter", supportsStreaming: true, contextModality: "text-only" },
  groq: { id: "groq", name: "Groq", keyLabel: "Groq API key", keyPlaceholder: "Paste your Groq key", endpointLabel: "GroqCloud", supportsStreaming: true, contextModality: "text-only" },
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
export type VibeProviderModel = {
  id: string;
  name: string;
  contextTokens?: number;
  inputTokenLimit?: number;
  nativeTools?: boolean;
  structuredOutput?: boolean;
};

export function describeVibeModel(model: VibeProviderModel): string[] {
  const details: string[] = [];
  if (Number.isSafeInteger(model.contextTokens) && model.contextTokens! > 0) details.push(model.contextTokens!.toLocaleString() + " context tokens");
  if (Number.isSafeInteger(model.inputTokenLimit) && model.inputTokenLimit! > 0) details.push(model.inputTokenLimit!.toLocaleString() + " input tokens maximum");
  if (typeof model.nativeTools === "boolean") details.push(model.nativeTools ? "Provider reports tool support" : "Provider reports no tool support");
  if (typeof model.structuredOutput === "boolean") details.push(model.structuredOutput ? "Provider reports structured output support" : "Provider reports no structured output support");
  return details;
}
export type VibeTokenUsage = { inputTokens?: number; outputTokens?: number; totalTokens?: number };

export function isVibeProviderId(value: unknown): value is VibeProviderId {
  return typeof value === "string" && Object.hasOwn(VIBE_PROVIDER_CATALOG, value);
}

// Personal connection guidance shared by the provider picker and setup panel.
export const PERSONAL_FREE_PROVIDERS = {
  "openrouter-free": { signup: "https://openrouter.ai/", keyUrl: "https://openrouter.ai/settings/keys", description: "Free models only · optional account authorization" },
  groq: { signup: "https://console.groq.com/", keyUrl: "https://console.groq.com/keys", description: "Developer tier available · check account billing" },
  google: { signup: "https://aistudio.google.com/", keyUrl: "https://aistudio.google.com/apikey", description: "Free tier in eligible projects · check data terms" },
  freeai: { signup: "https://www.freeai.com/", keyUrl: "https://www.freeai.com/settings/api", description: "Personal token · free coding route" },
} as const;
