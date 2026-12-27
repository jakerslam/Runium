import React, { useState } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { replaceStudioMatches, type StudioSearchOptions, type StudioSearchResult } from "../../runtime/codeStudioProjectSearch";
import { runStudioRegex } from "../../runtime/codeStudioSearchClient";

export function useStudioSearchFilters() {
  const [filename, setFilename] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [include, setInclude] = useState("");
  const [exclude, setExclude] = useState("");
  return { filename, setFilename, wholeWord, setWholeWord, include, setInclude, exclude, setExclude };
}

export function StudioSearchFilters({ filters }: { filters: ReturnType<typeof useStudioSearchFilters> }) {
  return <details className="cp-search-filters"><summary>Search filters</summary>
    <label><input type="checkbox" checked={filters.filename} onChange={e => filters.setFilename(e.target.checked)}/> Search file names</label>
    <label><input type="checkbox" checked={filters.wholeWord} onChange={e => filters.setWholeWord(e.target.checked)}/> Whole word</label>
    <label>Include paths <input value={filters.include} onChange={e => filters.setInclude(e.target.value)} placeholder="src/**, *.ts"/></label>
    <label>Exclude paths <input value={filters.exclude} onChange={e => filters.setExclude(e.target.value)} placeholder="*.test.ts, dist/**"/></label>
  </details>;
}

function SearchMatch({ result }: { result: StudioSearchResult }) {
  if (result.file.unloaded) return <span>{result.snippet}</span>;
  const content = result.file.content;
  const start = content.lastIndexOf("\n", result.from - 1) + 1;
  const end = content.indexOf("\n", result.to);
  const from = Math.max(start, result.from - 120), to = Math.min(end < 0 ? content.length : end, result.to + 120);
  return result.from === result.to ? <span>{result.file.name}</span> : <span>
    {from > start && "…"}{content.slice(from, result.from)}<mark>{content.slice(result.from, result.to)}</mark>{content.slice(result.to, to)}{end >= 0 && to < end && "…"}
  </span>;
}

export function StudioSearchResults({ results, onOpen }: { results: StudioSearchResult[]; onOpen: (result: StudioSearchResult) => void }) {
  const groups = new Map<string, StudioSearchResult[]>();
  for (const result of results.slice(0, 200)) {
    const group = groups.get(result.file.id) ?? [];
    group.push(result); groups.set(result.file.id, group);
  }
  return <div className="cp-project-search-results" aria-label="Search results">
    {[...groups.values()].map(group => <details key={group[0]!.file.id} open>
      <summary>{group[0]!.file.name} <small>({group.length})</small></summary>
      {group.map(result => <button key={result.from} type="button" onClick={() => onOpen(result)}>
        <strong>Line {result.line}</strong><SearchMatch result={result} />
      </button>)}
    </details>)}
  </div>;
}

function replacementExcerpt(before: string, after: string) {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  let end = 0;
  while (end < before.length - start && end < after.length - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end++;
  const context = Math.max(0, start - 100);
  const prefix = context ? "…" : "";
  const suffix = before.length - end + 100 < before.length ? "…" : "";
  return {
    before: prefix + before.slice(context, Math.min(before.length, before.length - end + 100)).slice(0, 1200) + suffix,
    after: prefix + after.slice(context, Math.min(after.length, after.length - end + 100)).slice(0, 1200) + suffix,
  };
}

export function StudioReplaceReview({ project, options, replacement, disabled, onApply, loadProjectSource }: {
  project: SandboxProject; options: StudioSearchOptions; replacement: string; disabled: boolean;
  onApply: (base: SandboxProject, next: SandboxProject) => Promise<void>;
  loadProjectSource?: () => Promise<SandboxProject>;
}) {
  const [review, setReview] = useState<{ base: SandboxProject; next: SandboxProject; selected: Set<string> } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const prepare = async () => {
    setBusy(true); setError("");
    try {
      const source = loadProjectSource ? await loadProjectSource() : project;
      const next = options.regex ? await runStudioRegex(source, options, new AbortController().signal, replacement) : replaceStudioMatches(source, options, replacement);
      if (Array.isArray(next)) throw new Error("Invalid replacement result.");
      const changed = next.files.filter((file, i) => file.content !== source.files[i]?.content);
      setReview({ base: source, next, selected: new Set(changed.map(file => file.id)) });
    } catch (e) { setError(e instanceof Error ? e.message : "Replacement could not be prepared."); }
    finally { setBusy(false); }
  };
  const apply = async () => {
    if (!review) return;
    setBusy(true); setError("");
    try {
      const next = { ...review.next, files: review.next.files.map((file, i) => review.selected.has(file.id) ? file : review.base.files[i]!) };
      await onApply(review.base, next); setReview(null);
    } catch (e) { setError(e instanceof Error ? e.message : "Replacement failed."); }
    finally { setBusy(false); }
  };
  return <>
    <button type="button" disabled={disabled || busy || options.filename} onClick={() => { void prepare(); }}>Review replacements</button>
    {error && <p role="alert">{error}</p>}
    {review && <section className="cp-replace-review" aria-label="Review replacements">
      <strong>Review replacements</strong>
      {review.next.files.filter((file, i) => file.content !== review.base.files[i]?.content).map(file => <details key={file.id}>
        <summary><label onClick={e => e.stopPropagation()}><input type="checkbox" checked={review.selected.has(file.id)} onChange={e => {
          const selected = new Set(review.selected); if (e.target.checked) selected.add(file.id); else selected.delete(file.id);
          setReview({ ...review, selected });
        }}/> {file.name}</label></summary>
        <div>{(() => {
          const excerpt = replacementExcerpt(review.base.files.find(f => f.id === file.id)?.content ?? "", file.content);
          return <><small>Before</small><pre>{excerpt.before}</pre><small>After</small><pre>{excerpt.after}</pre></>;
        })()}</div>
      </details>)}
      <button type="button" disabled={!review.selected.size || busy} onClick={() => { void apply(); }}>Apply selected</button>
      <button type="button" onClick={() => { setReview(null); setError(""); }}>Cancel</button>
    </section>}
  </>;
}
