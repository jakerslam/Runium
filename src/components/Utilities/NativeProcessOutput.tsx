import { useState } from "react";
import type { NativeRuntimeController } from "./useNativeRuntime";

export function NativeProcessOutput({ runtime }: { runtime: NativeRuntimeController }) {
  const [selected, setSelected] = useState("");
  const [cleared, setCleared] = useState<Record<string, number>>({});
  const [stream, setStream] = useState<"output" | "stdout" | "stderr">("output");
  const [notice, setNotice] = useState("");
  const process = runtime.operations.find(p => p.id === selected) ?? runtime.operations.at(-1);
  const key = (process?.id ?? "") + ":" + stream;
  const output = process?.[stream] ?? "";
  const visible = output.slice(Math.min(cleared[key] ?? 0, output.length));
  return <section className="rn-native-output" aria-label="Native process output">
    <header><strong>Native process output</strong><span>Read only</span></header>
    <div>
      <select aria-label="Native process" value={process?.id ?? ""} onChange={e => setSelected(e.target.value)}>
        {!process && <option value="">No processes</option>}
        {runtime.operations.map(p => <option key={p.id} value={p.id}>{p.kind} · {p.state} · {p.id.slice(0, 8)}</option>)}
      </select>
      <select aria-label="Output stream" value={stream} onChange={e => setStream(e.target.value as typeof stream)}>
        <option value="output">Combined</option><option value="stdout">Standard output</option><option value="stderr">Standard error</option>
      </select>
      <button disabled={!visible} onClick={() => { void navigator.clipboard.writeText(visible).then(() => setNotice("Copied")).catch(() => setNotice("Clipboard unavailable")); }}>Copy</button>
      <button disabled={!visible} onClick={() => { setCleared(old => ({ ...old, [key]: output.length })); setNotice(""); }}>Clear view</button>
      {process?.state === "running" && <button onClick={() => void runtime.stop(process.id)}>Stop</button>}
    </div>
    {process && <div className="rn-native-diagnostics">
      <small>Operation {process.id} · {process.kind} · {process.state}</small>
      <small>Started {new Date(process.started).toLocaleString()}{process.finished ? " · Finished " + new Date(process.finished).toLocaleString() : ""}</small>
      <small>{process.exitCode != null ? "Exit " + process.exitCode : ""}{process.signal ? " · " + process.signal : ""}{process.reason ? " · " + process.reason : ""}</small>
      {process.state === "failed" && <small>Review the error output, check the runtime and lockfile, then inspect and retry the operation.</small>}
    </div>}
    <pre>{visible || "No output."}</pre><small role="status">{notice}</small>
  </section>;
}
