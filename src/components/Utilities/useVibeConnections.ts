import { useEffect, useState } from "react";
import { connectOpenRouter } from "../../runtime/openRouterOAuth";
import { readLocalSelection, saveLocalSelection, type LocalDiscovery } from "../../runtime/nativeLocalAi";
import { connectionFailure, fetchVibeModels, testVibeModel } from "../../runtime/vibeApiClient";
import { isVibeProviderId, VIBE_PROVIDER_CATALOG, type VibeProviderId, type VibeTokenUsage, type VibeProviderModel } from "../../runtime/vibeProviderContract";

const modelPreferenceKey = "runium:vibe:model-preferences:v1";
const sessionProviderConnections = new Map<VibeProviderId, { apiKey: string; models: VibeProviderModel[] }>();
export const sessionUsageTotals = new Map<VibeProviderId, VibeTokenUsage>();
function readModelPreferences(): { provider: VibeProviderId; models: Partial<Record<VibeProviderId, string>> } {
  try {
    const value = JSON.parse(localStorage.getItem(modelPreferenceKey) ?? "null") as { provider?: unknown; models?: unknown } | null;
    const models = value?.models && typeof value.models === "object" ? value.models as Record<string, unknown> : {};
    return {
      provider: isVibeProviderId(value?.provider) ? value.provider : "ollama",
      models: Object.fromEntries(Object.entries(models).filter(([provider, model]) => isVibeProviderId(provider) && typeof model === "string")) as Partial<Record<VibeProviderId, string>>,
    };
  } catch { return { provider: "ollama", models: {} }; }
}

export function useVibeConnections() {
  const [localActive, setLocalActive] = useState(() => readLocalSelection().active);
  const [discovery, setDiscovery] = useState<LocalDiscovery | null>(() => readLocalSelection().discovery);
  const [localModel, setLocalModel] = useState(() => readLocalSelection().model);
  const [context, setContext] = useState(() => readLocalSelection().context);
  const [limit, setLimit] = useState(() => readLocalSelection().limit);
  const [localBusy, setLocalBusy] = useState(false);
  useEffect(() => {
    saveLocalSelection({ active: localActive, model: localModel, discovery, context, limit });
  }, [localActive, localModel, discovery, context, limit]);
  const local = { active: localActive, activate: setLocalActive, discovery, setDiscovery, model: localModel,
    setModel: setLocalModel, context, setContext, limit, setLimit, busy: localBusy, setBusy: setLocalBusy };
  const [modelPreferences, setModelPreferences] = useState(readModelPreferences);
  const provider = modelPreferences.provider;
  const model = modelPreferences.models[provider] ?? "";
  const [apiKeys, setApiKeys] = useState<Partial<Record<VibeProviderId, string>>>(() => Object.fromEntries([...sessionProviderConnections].map(([id, value]) => [id, value.apiKey])) as Partial<Record<VibeProviderId, string>>);
  const [modelsByProvider, setModelsByProvider] = useState<Partial<Record<VibeProviderId, VibeProviderModel[]>>>(() => Object.fromEntries([...sessionProviderConnections].map(([id, value]) => [id, value.models])) as Partial<Record<VibeProviderId, VibeProviderModel[]>>);
  const [verifiedKeys, setVerifiedKeys] = useState<Partial<Record<VibeProviderId, string>>>(() => Object.fromEntries([...sessionProviderConnections].map(([id, value]) => [id, value.apiKey])) as Partial<Record<VibeProviderId, string>>);
  const [verifiedModels, setVerifiedModels] = useState<Partial<Record<VibeProviderId, string>>>({});
  const [connectionBusy, setConnectionBusy] = useState(false);
  const [oauthBusy, setOauthBusy] = useState(false);
  const [connectionError, setConnectionError] = useState("");
  const [connectionNotice, setConnectionNotice] = useState("");
  const [connectionIssue, setConnectionIssue] = useState<{ kind: "auth" | "unavailable"; message: string } | null>(null);
  useEffect(() => { if (localActive && discovery) setConnectionIssue(null); }, [localActive, discovery]);
  const apiKey = apiKeys[provider] ?? "";
  const providerModels = modelsByProvider[provider] ?? [];
  const keyVerified = !!apiKey && verifiedKeys[provider] === apiKey;
  const modelVerified = keyVerified && verifiedModels[provider] === model;
  const connected = keyVerified && !!model && providerModels.some(item => item.id === model);
  const providerName = VIBE_PROVIDER_CATALOG[provider].name;
  const status = modelVerified ? providerName + " · Model tested" : connected ? providerName + (provider === "omniroute" ? " · Account connected" : " · Key verified") : apiKey ? providerName + " · Load models" : providerName + " · Add key";
  const setProvider = (next: VibeProviderId) => {
    setConnectionIssue(null);
    setLocalActive(false);
    setModelPreferences(current => ({ ...current, provider: next }));
    setConnectionError(""); setConnectionNotice("");
  };
  const setModel = (next: string) => setModelPreferences(current => ({ ...current, models: { ...current.models, [provider]: next } }));
  const setProviderKey = (next: string) => {
    setConnectionIssue(null);
    setLocalActive(false);
    if (!next) sessionProviderConnections.delete(provider);
    else sessionProviderConnections.set(provider, { apiKey: next, models: [] });
    setApiKeys(current => ({ ...current, [provider]: next }));
    setModelsByProvider(current => ({ ...current, [provider]: [] }));
    setVerifiedKeys(current => ({ ...current, [provider]: undefined }));
    setVerifiedModels(current => ({ ...current, [provider]: undefined }));
    setConnectionError(""); setConnectionNotice("");
  };
  const loadProviderModels = async (suppliedKey?: string) => {
    const key = suppliedKey ?? apiKey;
    if (!key.trim() || connectionBusy) return;
    setConnectionBusy(true); setConnectionError(""); setConnectionNotice("");
    const abort = new AbortController();
    try {
      const models = await fetchVibeModels(provider, key, abort.signal);
      if (!models.length) throw new Error("The provider returned no text-chat models for this key.");
      setLocalActive(false);
      setConnectionIssue(null);
      sessionProviderConnections.set(provider, { apiKey: key, models });
      setApiKeys(current => ({ ...current, [provider]: key }));
      setModelsByProvider(current => ({ ...current, [provider]: models }));
      setVerifiedKeys(current => ({ ...current, [provider]: key }));
      const preferred = model && models.some(item => item.id === model) ? model : models[0]!.id;
      setModel(preferred);
      setVerifiedModels(current => ({ ...current, [provider]: undefined }));
      setConnectionNotice(`${models.length} model IDs loaded from ${providerName}. Model-specific features are not inferred from the catalog.`);
    } catch (reason) {
      setConnectionError(reason instanceof Error ? reason.message : "Could not load models from the provider.");
      const kind = connectionFailure(reason);
      if (kind) {
        setConnectionIssue({ kind, message: reason instanceof Error ? reason.message : "Connection unavailable." });
        setVerifiedKeys(current => ({ ...current, [provider]: undefined }));
      }
    } finally { setConnectionBusy(false); }
  };
  const connectOpenRouterAccount = async () => {
    if (connectionBusy || oauthBusy || (provider !== "openrouter" && provider !== "openrouter-free")) return;
    setOauthBusy(true);
    setConnectionError(""); setConnectionNotice("");
    try {
      const key = await connectOpenRouter();
      await loadProviderModels(key);
    } catch (error) {
      setConnectionError(error instanceof Error ? error.message : "OpenRouter connection failed.");
    } finally { setOauthBusy(false); }
  };
  const connectOmniRoute = async () => {
    if (connectionBusy) return;
    setConnectionBusy(true); setConnectionError(""); setConnectionNotice("");
    try {
      const models = await fetchVibeModels("omniroute", "");
      if (!models.length) throw new Error("No authorized free routes are available.");
      const marker = "account-session";
      sessionProviderConnections.set("omniroute", { apiKey: marker, models });
      setApiKeys(c => ({ ...c, omniroute: marker }));
      setVerifiedKeys(c => ({ ...c, omniroute: marker }));
      setModelsByProvider(c => ({ ...c, omniroute: models }));
      setLocalActive(false); setConnectionIssue(null);
      setModelPreferences(c => ({ ...c, provider: "omniroute", models: { ...c.models, omniroute: models[0]!.id } }));
      setConnectionNotice("Authorized routing policies loaded.");
    } catch (error) { setConnectionError(error instanceof Error ? error.message : "OmniRoute is unavailable."); }
    finally { setConnectionBusy(false); }
  };
  const testSelectedModel = async () => {
    if (!connected || connectionBusy) return;
    setConnectionBusy(true); setConnectionError(""); setConnectionNotice("");
    const abort = new AbortController();
    try {
      const result = await testVibeModel(provider, apiKey, model, abort.signal);
      if (!result.tested) throw new Error("The provider did not confirm its test response.");
      setVerifiedModels(current => ({ ...current, [provider]: model }));
      setConnectionNotice(`${providerName} answered a short model test. Your provider may bill this request.`);
    } catch (reason) {
      setVerifiedModels(current => ({ ...current, [provider]: undefined }));
      setConnectionError(reason instanceof Error ? reason.message : "Could not test the selected model.");
    } finally { setConnectionBusy(false); }
  };


  useEffect(() => {
    try { localStorage.setItem(modelPreferenceKey, JSON.stringify(modelPreferences)); } catch { /* Optional preferences. */ }
  }, [modelPreferences]);
  const restoreThreadSelection = (selection: { provider?: string; model?: string; local?: boolean; localModel?: string }) => {
    if (selection.provider && isVibeProviderId(selection.provider)) {
      const next = selection.provider;
      setModelPreferences(current => ({ ...current, provider: next, models: {
        ...current.models, ...(selection.model ? { [next]: selection.model } : {}),
      } }));
      setConnectionError(""); setConnectionNotice(""); setConnectionIssue(null);
    }
    if (selection.localModel && discovery?.models.some(item => item.id === selection.localModel)) setLocalModel(selection.localModel);
    setLocalActive(selection.local === true && !!discovery);
  };
  const clearProvider = () => setProviderKey("");
  const reportConnectionFailure = (reason: unknown) => {
    const kind = connectionFailure(reason);
    if (!kind) return;
    setConnectionIssue({ kind, message: reason instanceof Error ? reason.message : "Connection interrupted." });
    if (localActive) setDiscovery(null);
    else {
      setVerifiedKeys(current => ({ ...current, [provider]: undefined }));
      setVerifiedModels(current => ({ ...current, [provider]: undefined }));
    }
  };
  const configuredModels = Object.entries(modelsByProvider).flatMap(([id, models]) =>
    isVibeProviderId(id) && verifiedKeys[id] && verifiedKeys[id] === apiKeys[id]
      ? (models ?? []).map(item => ({ provider: id, ...item })) : []);
  const selectConfiguredModel = (id: VibeProviderId, selected: string) => {
    if (!configuredModels.some(item => item.provider === id && item.id === selected)) return;
    setLocalActive(false); setConnectionIssue(null); setConnectionError(""); setConnectionNotice("");
    setModelPreferences(current => ({ ...current, provider: id, models: { ...current.models, [id]: selected } }));
  };
  return { configuredModels, selectConfiguredModel, local, useApi: () => setLocalActive(false), provider, model, apiKey, providerModels, connected, modelVerified, providerName, status,
    restoreThreadSelection, setProvider, setModel: (next: string) => {
      setLocalActive(false); setModel(next); setVerifiedModels(current => ({ ...current, [provider]: undefined }));
    }, setProviderKey, clearProvider, loadProviderModels, testSelectedModel,
    connectOmniRoute, connectOpenRouterAccount, connectionBusy: connectionBusy || oauthBusy, connectionError, connectionNotice, connectionIssue, reportConnectionFailure };
}
export type VibeConnections = ReturnType<typeof useVibeConnections>;
