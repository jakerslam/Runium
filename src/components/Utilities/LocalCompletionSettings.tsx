import { useEffect, useSyncExternalStore } from "react";
import { LOCAL_COMPLETION_AVAILABLE, localCompletion } from "../../runtime/localCompletionService";
import { LOCAL_COMPLETION_MODELS, type LocalBackend, type LocalModel } from "../../runtime/localCompletionProtocol";

export function LocalCompletionSettings() {
  const state = useSyncExternalStore(localCompletion.subscribe, localCompletion.getSnapshot, localCompletion.getSnapshot);
  useEffect(() => { if (LOCAL_COMPLETION_AVAILABLE) void localCompletion.checkCache(); }, []);
  if (!LOCAL_COMPLETION_AVAILABLE) return <fieldset className="cp-local-completion-settings">
    <legend>Local AI Completion</legend>
    <p>Local completion is unavailable in this release. Existing editor suggestions remain available.</p>
  </fieldset>;
  const model = LOCAL_COMPLETION_MODELS[state.model];
  const loading = state.status === "loading";
  return <fieldset className="cp-local-completion-settings">
    <legend>Local AI Completion</legend>
    <p>Optional experimental suggestions run in your browser. Source stays on this device. Model downloads require your approval.</p>
    <label>Model <select value={state.model} disabled={loading} onChange={event => localCompletion.configure(event.target.value as LocalModel, state.backend)}>
      {Object.entries(LOCAL_COMPLETION_MODELS).map(([id, spec]) => <option key={id} value={id}>{spec.label}</option>)}
    </select></label>
    <label>Runtime <select value={state.backend} disabled={loading} onChange={event => localCompletion.configure(state.model, event.target.value as LocalBackend)}>
      <option value="wasm">CPU (WASM)</option><option value="webgpu" disabled={typeof navigator !== "undefined" && !("gpu" in navigator)}>WebGPU</option>
    </select></label>
    <p>Model files are approximately {Math.round(model.bytes / 1_000_000)} MB, plus the local runtime. <a href={model.license} target="_blank" rel="noreferrer">Model license</a></p>
    {loading && <progress value={state.progress} max={100} aria-label="Model download progress" />}
    <div className="cp-local-completion-actions">
      {loading ? <button type="button" onClick={() => localCompletion.disable()}>Cancel</button>
        : state.enabled ? <button type="button" onClick={() => localCompletion.disable()}>Disable local completion</button>
        : <button type="button" onClick={() => { void localCompletion.enable(!state.downloaded); }}>{state.downloaded ? "Enable cached model" : "Download and enable"}</button>}
      <button type="button" disabled={loading} onClick={() => { void localCompletion.remove(); }}>Remove downloaded models</button>
    </div>
    <label><input type="checkbox" checked={state.automatic} onChange={event => localCompletion.setAutomatic(event.target.checked)} /> Automatic suggestions</label>
    <p>Use Ctrl+Alt+Space or Cmd+Option+Space for a suggestion. Tab accepts and Escape dismisses.</p>
    <p role="status">{state.message || (state.downloaded ? "Model cached." : "Model not downloaded.")}</p>
  </fieldset>;
}
