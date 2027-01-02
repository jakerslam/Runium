import { useEffect, useMemo, useState } from "react";
import { Cpu, Globe } from "lucide-react";
import { recommendProjectRuntime } from "../../runtime/projectRuntimeRecommendation";
import type { SandboxProject } from "./codePlaygroundHelpers";
import type { NativeOperation } from "../../runtime/developmentProvider";
import type { NativeRuntimeController } from "./useNativeRuntime";

export function NativeRuntimeSettings({ runtime: r, project }: { runtime: NativeRuntimeController; project: SandboxProject }) {
  const recommendation = useMemo(() => recommendProjectRuntime(project), [project.files]);
  const [native, setNative] = useState(r.active);
  const [code, setCode] = useState("");
  const [approval, setApproval] = useState<NativeOperation | "workspace" | "full-stack" | null>(null);
  const [syncReview, setSyncReview] = useState(false);
  useEffect(() => { if (r.paired) setCode(""); }, [r.paired]);
  return <fieldset className="rn-native-settings"><legend>Project runtime</legend>
    <div className="rn-native-options">
      <button type="button" aria-pressed={!native} onClick={() => { setNative(false); setApproval(null); if (r.active) r.browser(); }}><Globe size={20}/><strong>Browser</strong><small>No installation</small></button>
      <button type="button" aria-pressed={native} disabled={!r.enabled} onClick={() => setNative(true)}><Cpu size={20}/><strong>Native</strong><small>Local development</small></button>
    </div>
    {recommendation.preferred === "local" && <div role="status"><p>Local development may be a better fit for this project.</p>{recommendation.reasons.map(reason => <p key={reason}>{reason}</p>)}<small>Recommendations do not start processes or grant access.</small></div>}
    {recommendation.preferred === "unknown" && <p role="status">Runtime recommendation unavailable. {recommendation.reasons.join(" ")}</p>}
    {!r.enabled && <p>Native execution is experimental and awaits owner security approval. Browser projects remain available.</p>}
    {native && r.enabled && <>
      <p>Native programs run with your operating-system permissions. Use trusted disposable projects only.</p>
      {!r.paired ? <>
        <p>Start the private experimental companion with an empty, private workspace parent. Paste its pairing code.</p>
        <label>Native pairing code<input type="password" autoComplete="off" value={code} onChange={e => setCode(e.target.value.trim())}/></label>
        <button type="button" disabled={!code || r.working} onClick={() => { void r.pair(code); }}>Pair companion</button>
      </> : <>
        <p>Companion paired · {r.workspace ? "Workspace authorized" : "Workspace authorization required"}</p>
        <ul className="rn-native-tools">{r.tools.map(t => <li key={t.name}><span>{t.name}</span><span>{t.available ? t.version : "Not detected"}</span></li>)}</ul>
        {!r.workspace && <>
          <button type="button" onClick={() => setApproval("workspace")}>Authorize project workspace</button>
          {r.checkouts.map(checkout => <button type="button" key={checkout.id} disabled={r.working} onClick={() => void r.reviewCheckout(checkout.id)}>Review local checkout · {checkout.label}</button>)}
          {r.checkoutReview && <div className="rn-native-confirm" role="group" aria-label="Review local checkout">
            <p>Create an isolated native snapshot of {r.checkouts.find(c => c.id === r.checkoutReview?.id)?.label}? {r.checkoutReview.count} files · {Math.ceil(r.checkoutReview.total / 1024)} KiB. The original checkout will remain unchanged. Git history is not included.</p>
            <button type="button" onClick={r.cancelCheckout}>Cancel</button>
            <button type="button" disabled={r.working} onClick={() => void r.openCheckout()}>Authorize snapshot</button>
          </div>}
        </>}
        {r.location && <p>Workspace · <code>{r.location}</code></p>}
        {r.workspace && <>
          {r.recoveries.map(id => <button key={id} type="button" disabled={r.working} onClick={() => void r.reviewRecovery(id)}>Review interrupted sync · {id}</button>)}
          {r.recovery && <div className="rn-native-confirm" role="group" aria-label="Review recovery">
            <p>Restore the source from before this interrupted sync? Stop native processes first.</p>
            <p>Files · {r.recovery.plan.files.join(", ") || "None"}</p>
            {r.recovery.plan.conflicts.length > 0 && <p role="alert">External changes prevent rollback · {r.recovery.plan.conflicts.join(", ")}. Preserve these files before resolving manually.</p>}
            <button type="button" onClick={r.cancelRecovery}>Cancel recovery</button>
            <button type="button" disabled={r.working || !!r.recovery.plan.conflicts.length} onClick={() => void r.applyRecovery()}>Confirm rollback</button>
          </div>}
          {r.mode === "checkout" ? <p role="status">Isolated checkout snapshot · edits stay in the native copy. Browser synchronization and Git history are unavailable for this snapshot.</p> : <>
          <label><input type="checkbox" checked={r.autoSync} onChange={e => r.setAutoSync(e.target.checked)}/> Automatically sync browser edits after a short delay</label>
          <small>Conflicts, external changes and deletions require review.</small>
          {r.nativeChanged && <p role="status">Native files may have changed. Review synchronization.</p>}
          {r.watchUnavailable && <p>File watching is unavailable. Review synchronization to check for external changes.</p>}
          <button type="button" disabled={r.working} onClick={() => { void r.reviewSync(); setSyncReview(true); }}>Review synchronization</button>
          <button type="button" disabled={r.working} onClick={() => void r.inspect()}>Inspect project</button>
          </>}
          {r.inspection && <>
            <p>Package manager · {r.inspection.manager ?? "Supported lockfile missing"}</p>
            {r.inspection.scripts.server && r.inspection.scripts.dev && <button type="button" disabled={r.working || !r.inspection.installed}
              onClick={() => setApproval("full-stack")}>Review full-stack development</button>}
            {(["install", "server", "dev", "test", "build"] as const).map(kind => <div className="rn-native-operation" key={kind}>
              <span>{kind} {kind !== "install" && r.inspection?.scripts[kind] ? " · " + r.inspection.scripts[kind] : ""}</span>
              <button type="button" disabled={r.working || !r.inspection?.manager || (kind !== "install" && !r.inspection?.scripts[kind])}
                onClick={() => setApproval(kind)}>Review {kind}</button>
            </div>)}
          </>}
          {r.operations.map(p => <details key={p.id} open={p.state === "running"}>
            <summary>{p.kind} · {p.state}{p.exitCode != null ? " · exit " + p.exitCode : ""}</summary>
            {p.state === "running" && <button type="button" onClick={() => void r.stop(p.id)}>Stop {p.kind}</button>}
            {p.preview && <a href={p.preview} target="_blank" rel="noreferrer">Open native preview</a>}
            <pre>{p.output || "Waiting for output…"}</pre>
          </details>)}
        </>}
        <button type="button" onClick={() => { setNative(false); r.browser(); }}>Disconnect</button>
      </>}
      {approval && <div className="rn-native-confirm" role="group" aria-label="Confirm native operation">
        <p>{approval === "workspace" ? "Create a new native copy of this project in the authorized parent directory? Protected and generated files are excluded." :
          approval === "install" ? "Install dependencies from the detected lockfile? Lifecycle scripts are disabled. This may download packages." :
          approval === "full-stack" ? "Run the inspected server and dev scripts after the backend becomes healthy? " + r.inspection?.scripts.server + " · " + r.inspection?.scripts.dev + ". These programs run with your OS permissions." :
          "Run " + approval + " using the inspected project script: " + (r.inspection?.scripts[approval] ?? "") + ". This executes project code with your OS permissions."}</p>
        <button type="button" onClick={() => setApproval(null)}>Cancel</button>
        <button type="button" disabled={r.working} onClick={() => { const op = approval; setApproval(null); if (op === "workspace") void r.materialize(); else if (op === "full-stack") void r.startFullStack(); else void r.start(op); }}>Confirm {approval}</button>
      </div>}
      {syncReview && r.plan && <div className="rn-native-confirm">
        <p>Browser writes · {r.plan.writes.join(", ") || "None"}</p><p>Browser deletions · {r.plan.deletes.join(", ") || "None"}</p>
        <p>Incoming native changes · {r.plan.incoming.join(", ") || "None"}</p>
        {r.plan.conflicts.map(name => <label key={name}>{name} conflict
          <select value={r.choices[name] ?? ""} onChange={e => r.choose(name, e.target.value)}>
            <option value="">Choose version</option><option value="browser">Browser</option><option value="native">Native</option>
          </select>
        </label>)}
        <details><summary>Review native files</summary>{r.plan.incomingFiles.filter(f => [...r.plan!.incoming, ...r.plan!.conflicts].includes(f.name)).map(f =>
          <div key={f.name}><strong>{f.name}</strong><pre>{f.content.slice(0, 20000)}</pre></div>)}</details>
        <button type="button" onClick={() => { setSyncReview(false); r.cancelPlan(); }}>Cancel sync</button>
        <button type="button" disabled={r.working || r.plan.conflicts.some(n => !r.choices[n])} onClick={() => { void r.applySync(); setSyncReview(false); }}>Confirm synchronization</button>
      </div>}
    </>}
    {r.error && <p role="alert">{r.error}</p>}
  </fieldset>;
}
