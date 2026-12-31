import { useEffect, useRef, useState } from "react";
import { calibrationKeyFor, readCalibration, deleteLocalModel, hasLocalAiSession, discoverLocalAi, disconnectLocalAi, downloadLocalModel, readLocalHardware, streamLocalChat, pairLocalAi, recommendLocalModel, unloadLocalModel, type LocalDiscovery } from "../../runtime/nativeLocalAi";
import { RuniumSelect } from "./RuniumSelect";
import { createPortal } from "react-dom";
import { Check, Clipboard, ExternalLink } from "lucide-react";
const gib = (n: number) => (n / 1024 ** 3).toFixed(1) + " GiB";

export function LocalAiConnections({ discovery, setDiscovery, model, setModel, activate, active, busy, context, setContext, limit, setLimit, footerTarget, onDone }: {
  discovery: LocalDiscovery | null; setDiscovery: (d: LocalDiscovery | null) => void;
  model: string; setModel: (id: string) => void; activate: (active: boolean) => void; active: boolean; busy: boolean; context: number; setContext: (n: number) => void; limit: number; setLimit: (n: number) => void;
  footerTarget?: HTMLElement | null; onDone(): void;
}) {
  const [code, setCode] = useState("");
  const [showPairing, setShowPairing] = useState(false);
  const [paired, setPaired] = useState(hasLocalAiSession);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState("");
  const validCode = /^[a-f0-9]{64}$/.test(code);
  const copy = async (command: string) => {
    try { await navigator.clipboard.writeText(command); setCopied("Command copied."); }
    catch { setCopied("Select the command to copy it manually."); }
  };
  const command = (text: string) => <div className="rn-ai-command"><div><span>Terminal command</span>
    <button type="button" onClick={() => void copy(text)} aria-label={"Copy " + text}><Clipboard size={14}/> Copy</button></div><pre tabIndex={0}>{text}</pre></div>;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmUnload, setConfirmUnload] = useState(false);
  const [download, setDownload] = useState("");
  const downloadController = useRef<AbortController | null>(null);
  const calibrationController = useRef<AbortController | null>(null);
  const [calibration, setCalibration] = useState("");
  const [calibrating, setCalibrating] = useState(false);
  const selected = discovery?.models.find(m => m.id === model);
  const calibrationKey = selected?.digest && discovery ? calibrationKeyFor(discovery.version, selected.digest!, context) : "";
  useEffect(() => {
    try { setCalibration(selected?.digest && discovery ? readCalibration(discovery.version, selected.digest, context)?.summary ?? "" : ""); } catch { setCalibration(""); }
  }, [calibrationKey]);
  useEffect(() => () => { downloadController.current?.abort(); calibrationController.current?.abort(); }, []);
  useEffect(() => {
    if (hasLocalAiSession() && !discovery) void run(refresh);
    // Reuse an existing authorized session on entry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const recommended = discovery && recommendLocalModel(discovery, context);
  async function run(action: () => Promise<void>) {
    setWorking(true); setError(""); setNotice("");
    try { await action(); } catch (e) { setError(e instanceof Error ? e.message : "Local AI connection failed."); }
    finally { setWorking(false); }
  }
  async function refresh() {
    const result = await discoverLocalAi();
    setDiscovery(result);
    if (!result.models.some(m => m.id === model)) setModel(result.models.length === 1 ? result.models[0]!.id : "");
  }
  const connect = () => void run(async () => {
    await pairLocalAi(code); setPaired(true); setCode(""); await refresh();
  });
  async function calibrate() {
    if (!selected || !calibrationKey) return;
    const controller = new AbortController(); calibrationController.current = controller;
    setCalibrating(true); setError("");
    const start = performance.now(); let first = 0, output = 0, minFree = Infinity, maxFrame = 0, lastFrame = start, frame = 0;
    const observe = (now: number) => { maxFrame = Math.max(maxFrame, now - lastFrame); lastFrame = now; frame = requestAnimationFrame(observe); };
    frame = requestAnimationFrame(observe);
    const sample = () => { void readLocalHardware().then(h => { minFree = Math.min(minFree, h.freeMemory); }).catch(() => undefined); };
    sample(); const timer = window.setInterval(sample, 750);
    try {
      await streamLocalChat(selected.id, [{ role: "user", content: "Explain in three short sentences why a JavaScript array index can be undefined.", time: Date.now() }],
        controller.signal, text => { if (text && !first) first = performance.now(); }, usage => { output = usage.outputTokens ?? 0; }, context, 64);
      const end = performance.now();
      const result = "First token " + (first ? Math.round(first - start) + " ms" : "unavailable") +
        " · " + (first && output ? (output / Math.max(0.001, (end - first) / 1000)).toFixed(1) + " tokens/s" : "rate unavailable") +
        " · max frame gap " + Math.round(maxFrame) + " ms" + (Number.isFinite(minFree) ? " · min free " + gib(minFree) : "");
      setCalibration(result);
      try { localStorage.setItem(calibrationKey, JSON.stringify({ summary: result, firstMs: first ? first - start : Infinity, tokensPerSecond: first && output ? output / Math.max(0.001, (end - first) / 1000) : 0 })); } catch { /* Optional local record. */ }
    } catch (e) { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Calibration failed."); }
    finally { clearInterval(timer); cancelAnimationFrame(frame); calibrationController.current = null; setCalibrating(false); }
  }
  return <div className="rn-local-ai-panel">
    <div className="rn-ai-status" role="status"><span className={discovery ? "is-connected" : working ? "is-connecting" : ""}/>
      <div><strong>Ollama</strong><small>{working ? "Connecting…" : discovery ? "Connected · Running locally" : paired ? "Runtime unavailable" : "Not connected · Run models on your computer"}</small></div>
    </div>
    {!discovery && paired ? <>
      <p>The companion is paired. Start Ollama, then retry discovery.</p>
      <button type="button" className="rn-ai-secondary" disabled={working} onClick={() => void run(async () => {
        try { await disconnectLocalAi(); } finally { setPaired(false); }
      })}>Disconnect</button>
    </> : !discovery ? <>
      <p>Pair Runium Companion to discover models installed in Ollama.</p>
      {!showPairing ? <button type="button" className="rn-ai-primary" onClick={() => setShowPairing(true)}>Enter pairing code</button> : <>
        <label className="rn-ai-label">Pairing code<input type="password" autoComplete="off" value={code} onChange={e => setCode(e.target.value.trim())}
          aria-invalid={!!code && !validCode} placeholder="Paste one-time code"/></label>
        <small>Use the one-time code shown by runium-mcp local-ai.</small>
      </>}
      <details><summary>Set up Ollama and the companion</summary>
        <div className="rn-ai-guide-body">
          <p>Install and start <a href="https://ollama.com/download" target="_blank" rel="noreferrer">Ollama</a>, then install a model.</p>
          {command("ollama list")}
          <p>Install Node 24 or later and the <a href="https://github.com/jakerslam/Runium/raw/main/mcp/package/releases/runium-local-mcp-0.8.0.tgz" target="_blank" rel="noreferrer">Runium Companion package</a>. Run from its download folder.</p>
          {command("npm install --global ./runium-local-mcp-0.8.0.tgz")}
          {command("runium-mcp local-ai")}
          <p>Keep the companion running and paste its one-time pairing code above.</p>
        </div>
      </details>
      <p role="status">{copied}</p>
    </> : <>
      {discovery.models.length ? <label className="rn-ai-label">Installed local model
        <RuniumSelect aria-label="Installed local model" value={model} disabled={busy || working} onChange={e => { setModel(e.target.value); }}>
          <option value="">Choose a model</option>{discovery.models.map(m => <option key={m.id} value={m.id}>{m.id}{m.size ? " · " + gib(m.size) : ""}</option>)}
        </RuniumSelect>
      </label> : <p>No verified local completion models found. Install one using Ollama, then refresh.</p>}
      <details><summary>Local model capabilities</summary><p>Local models can propose reviewed edits to attached files. Terminal actions are unavailable.</p></details>
      {selected && <p>{[selected.family, selected.parameters, selected.quantization, selected.context && "Context " + selected.context].filter(Boolean).join(" · ")}</p>}
      {recommended && <p>Conservative estimate favors {recommended.id}. Calibration excludes models below 8 tokens/s or above 8 seconds to first output.</p>}
      <details><summary>Manage local connection</summary><div className="rn-local-ai-actions">
        <button type="button" disabled={working || busy} onClick={() => void run(refresh)}>Refresh models</button>
        <button type="button" disabled={!selected || busy || working} onClick={() => setConfirmUnload(true)}>Unload</button>
        <button type="button" disabled={!selected || busy || working} onClick={() => setConfirmDelete(true)}>Remove</button>
        <button type="button" disabled={working || busy} onClick={() => void run(async () => { try { await disconnectLocalAi(); } finally { setPaired(false); setDiscovery(null); activate(false); setModel(""); } })}>Disconnect</button>
      </div></details>
      <details><summary>Advanced settings and hardware</summary>
        <p>Ollama {discovery.version} · {discovery.hardware.platform} / {discovery.hardware.architecture} · {gib(discovery.hardware.totalMemory)} memory. {discovery.hardware.memorySource ?? "Memory estimates are approximate"}.</p>
        <label className="rn-vibe-connection-field">Context budget
          <RuniumSelect aria-label="Context budget" value={String(context)} disabled={busy || calibrating} onChange={e => setContext(Number(e.target.value))}>
            {[2048, 4096, 8192, 16384].map(n => <option key={n} value={n}>{n} tokens</option>)}
          </RuniumSelect>
        </label>
        <label className="rn-vibe-connection-field">Response length
          <RuniumSelect aria-label="Response length" value={String(limit)} disabled={busy} onChange={e => setLimit(Number(e.target.value))}>
            {[256, 512, 1024, 2048].map(n => <option key={n} value={n}>{n} tokens</option>)}
          </RuniumSelect>
        </label><p>Token estimates are approximate. Larger budgets use more memory.</p>
      </details>
      {selected && <div><p>Optional calibration runs a short local prompt and measures responsiveness.</p>
        <button type="button" disabled={busy || calibrating} onClick={() => void calibrate()}>Run calibration</button>
        {calibrating && <button type="button" onClick={() => calibrationController.current?.abort()}>Cancel calibration</button>}
        {calibration && <p role="status">{calibration}</p>}
      </div>}
      {!!discovery.catalog?.length && <details><summary>Download a coding model</summary>
        <p>Downloads contact Ollama's registry. Sizes are estimates. Disk space shown covers the home volume.</p>
        {discovery.hardware.homeDiskFree !== undefined && <p>Home volume free · {gib(discovery.hardware.homeDiskFree)}</p>}
        <label className="rn-vibe-connection-field">Model to download
          <RuniumSelect aria-label="Model to download" value={download} disabled={working || busy} onChange={e => setDownload(e.target.value)}>
            <option value="">Choose a model</option>{discovery.catalog.filter(m => !discovery.models.some(i => i.id === m.id)).map(m => <option key={m.id} value={m.id}>{m.id} · ~{gib(m.size)}</option>)}
          </RuniumSelect>
        </label>
        {download && <div><p>Download {download} into the shared Ollama model store?</p>
          <button type="button" disabled={working || busy} onClick={() => void run(async () => {
            const controller = new AbortController(); downloadController.current = controller;
            try { await downloadLocalModel(download, controller.signal, setNotice); await refresh(); setDownload(""); setNotice("Download complete."); }
            finally { downloadController.current = null; }
          })}>Confirm download</button>
          {working && <button type="button" onClick={() => downloadController.current?.abort()}>Cancel download</button>}
        </div>}
      </details>}
      {confirmDelete && <div><p>Remove {model} from the shared Ollama model store? Other applications will lose access to it.</p>
        <button type="button" onClick={() => setConfirmDelete(false)}>Cancel</button>
        <button type="button" onClick={() => { setConfirmDelete(false); void run(async () => {
          await deleteLocalModel(model); setModel(""); setDiscovery(await discoverLocalAi()); setNotice("Model removed.");
        }); }}>Confirm removal</button></div>}
      {confirmUnload && <div><p>Unload this model from the shared Ollama runtime? Other applications may be using it.</p>
        <button type="button" onClick={() => setConfirmUnload(false)}>Cancel</button>
        <button type="button" onClick={() => { setConfirmUnload(false); void run(async () => { await unloadLocalModel(model); setNotice("Unload requested."); }); }}>Confirm unload</button></div>}
    </>}
    {error && <p role="alert" className="rn-vibe-connection-message is-error">{error}</p>}
    {notice && <p role="status" className="rn-vibe-connection-message">{notice}</p>}
    {footerTarget && (discovery || paired || showPairing) && createPortal(
      <button type="button" className="rn-ai-primary" disabled={working || busy || (discovery ? !selected : !paired && !validCode)}
        onClick={() => discovery ? (activate(true), onDone()) : paired ? void run(refresh) : connect()}>
        {working ? "Connecting…" : discovery ? <><Check size={16}/> {active ? "Done" : "Use local model"}</> : paired ? "Retry discovery" : "Connect to Ollama"}
      </button>, footerTarget)}
  </div>;
}
