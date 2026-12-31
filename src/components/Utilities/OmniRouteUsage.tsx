import { useState } from "react";
import { fetchOmniRouteUsage } from "../../runtime/vibeApiClient";
import { RuniumSelect } from "./RuniumSelect";

const periods = [
  ["hour", "Current hour"], ["rolling60", "Rolling 60 minutes"], ["today", "Today"],
  ["rolling24", "Rolling 24 hours"], ["week", "Current week"], ["rolling7", "Rolling seven days"],
  ["month", "Current month"], ["rolling30", "Rolling 30 days"], ["lifetime", "Lifetime"],
] as const;

export function OmniRouteUsage() {
  const [period, setPeriod] = useState<string>("today");
  const [data, setData] = useState<Awaited<ReturnType<typeof fetchOmniRouteUsage>>>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  async function refresh() {
    setBusy(true); setError(""); setData(undefined);
    try { setData(await fetchOmniRouteUsage(period, zone)); }
    catch (e) { setError(e instanceof Error ? e.message : "Usage is unavailable."); }
    finally { setBusy(false); }
  }
  return <section className="rn-ai-panel-content" aria-label="OmniRoute usage">
    <h3>Usage</h3>
    <label className="rn-ai-label">Period
      <RuniumSelect value={period} onChange={e => { setPeriod(e.target.value); setData(undefined); }}>
        {periods.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </RuniumSelect>
    </label>
    <small>Calendar timezone {zone}</small>
    <button type="button" disabled={busy} onClick={() => void refresh()}>{busy ? "Loading…" : "Refresh usage"}</button>
    {error && <p role="alert">{error}</p>}
    {data && <div role="status">
      <p>{data.summary.totals.requests.toLocaleString()} attempts · {data.summary.totals.tokens.toLocaleString()} accounted tokens</p>
      <p>{data.rows.filter(r => r.usage_source === "reserved").length} requests use reserved estimates.</p>
      <h4>Rolling allowances</h4>
      <ul>{Object.entries(data.allowances ?? {}).map(([window, allowance]) => <li key={window}>
        {window} · {allowance.requestsRemaining.toLocaleString()} requests and {allowance.tokensRemaining.toLocaleString()} tokens remaining
        {allowance.nextExpiry ? ` · next release ${new Date(allowance.nextExpiry).toLocaleString()}` : ""}
      </li>)}</ul>
      <ul>{data.rows.slice(0, 20).map((r, i) => <li key={i}>
        {new Date(r.created).toLocaleString()} · {r.model} · {r.charged} tokens · {r.usage_source} · {r.state}
      </li>)}</ul>
    </div>}
  </section>;
}
