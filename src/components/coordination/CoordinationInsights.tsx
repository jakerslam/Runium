import { useEffect, useRef, useState } from "react";
import { GitHubCoordinationProvider } from "../../runtime/coordination/providers";
import type { InsightRange, RepositoryInsights } from "../../runtime/coordination/insights";

export function CoordinationInsights({ repository, token }: { repository?: string; token: string }) {
  const [range, setRange] = useState<InsightRange>(7);
  const [data, setData] = useState<RepositoryInsights | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    setData(null); setError(""); setLoading(false);
    return () => request.current?.abort();
  }, [repository, range]);
  async function load() {
    if (!repository) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true); setError("");
    try {
      const next = await new GitHubCoordinationProvider(repository, token.trim(), controller.signal).loadInsights(range);
      if (!controller.signal.aborted) setData(next);
    } catch (reason) {
      if (!controller.signal.aborted) {
        setData(null);
        setError(reason instanceof Error ? reason.message : "Could not load repository insights.");
      }
    } finally { if (!controller.signal.aborted) setLoading(false); }
  }
  const max = Math.max(1, ...(data?.days.map(day => day.count) ?? []));
  return <section className="dc-insights" aria-label="Development Insights">
    <header><div><h2>Development Insights</h2><p>Delivery evidence from the selected GitHub repository.</p></div>
      <label>Period <select value={range} onChange={event => setRange(Number(event.target.value) as InsightRange)}>
        <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
      </select></label>
    </header>
    {!repository ? <p className="dc-empty">Load a GitHub repository to inspect its delivery history.</p> : <>
      <p>{repository} · UTC calendar days, including today</p>
      <button type="button" className="dc-btn" disabled={loading} onClick={() => void load()}>{loading ? "Loading…" : data ? "Refresh insights" : "Load insights"}</button>
    </>}
    {error && <p role="alert" className="dc-error">{error}</p>}
    {data && <>
      <p role="status">{data.complete ? "History covered for the selected period (best effort)" : "Partial history · limited to 500 recently updated closed pull requests; all metrics below are partial"} · Checked {new Date(data.end).toLocaleString()}</p>
      <div className="dc-summary-strip">
        <div className="dc-metric"><strong>{data.merged.length}</strong><span>Merged pull requests{!data.complete && " (sample)"}</span></div>
        <div className="dc-metric"><strong>{data.medianMergeHours === null ? "—" : data.medianMergeHours.toFixed(1) + "h"}</strong><span>Median time to merge</span></div>
      </div>
      <h3>Development throughput</h3>
      <p>Pull requests merged per UTC day across all branches. Duration runs from creation to merge.</p>
      <div className="dc-insight-chart" role="img" aria-label={data.days.map(day => day.date + ": " + day.count).join(", ")}>
        {data.days.map(day => <span key={day.date} title={day.date + ": " + day.count} style={{ height: day.count / max * 100 + "%" }} />)}
      </div>
      <details><summary>Daily counts</summary><ul>{data.days.map(day => <li key={day.date}>{day.date} · {day.count}</li>)}</ul></details>
      <h3>Recent merged pull requests</h3>
      {data.merged.length ? <ul>{data.merged.slice(0, 10).map(pr => <li key={pr.number}>
        <a href={pr.url} target="_blank" rel="noreferrer">#{pr.number} {pr.title}</a> · <time dateTime={pr.mergedAt}>{pr.mergedAt.slice(0, 10)}</time>
      </li>)}</ul> : <p>No merged pull requests in the observed records.</p>}
    </>}
  </section>;
}
