"use client";

import React, { useEffect, useMemo, useState } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { detectProjectProcessors } from "../../compiler/processorDetection";
import { getProcessor } from "../../compiler/processorRegistry";
import { searchNpmPackages, type NpmSearchResult } from "../../runtime/codeStudioNpmSearch";
import { analyzeStudioImports } from "./codeStudioTypecheckClient";

export function CodeStudioPackageSettings({
  project,
  onUpdatePackages,
}: {
  project: SandboxProject;
  onUpdatePackages: (nextPackages: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NpmSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [undeclared, setUndeclared] = useState<string[]>([]);
  const [nodeWarnings, setNodeWarnings] = useState<{ file: string; module: string }[]>([]);

  const detected = useMemo(() => detectProjectProcessors(project), [project]);
  useEffect(() => {
    let cancelled = false;
    const files = project.files.map(({ id, name, content }) => ({ id, name, content }));
    if (!files.some(file => !file.content.startsWith("data:") && /\.(?:[cm]?[jt]sx?|vue|svelte)$/i.test(file.name))) {
      setUndeclared([]); setNodeWarnings([]);
      return () => { cancelled = true; };
    }
    void analyzeStudioImports(files, project.packages).then(result => {
      if (!cancelled) { setUndeclared(result.undeclared); setNodeWarnings(result.unsupportedNode); }
    }).catch(() => {
      if (!cancelled) { setUndeclared([]); setNodeWarnings([]); }
    });
    return () => { cancelled = true; };
  }, [project.files, project.packages]);

  const addPackage = (spec: string) => {
    const name = spec.startsWith("@") ? spec.replace(/^(@[^/]+\/[^@]+)@.*$/, "$1") : spec.split("@")[0]!;
    const filtered = project.packages.filter(p => (p.startsWith("@") ? p.replace(/^(@[^/]+\/[^@]+)@.*$/, "$1") : p.split("@")[0]!) !== name);
    onUpdatePackages([...filtered, spec]);
  };

  const removePackage = (spec: string) => {
    onUpdatePackages(project.packages.filter(p => p !== spec));
  };

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setSearchError("");
    try {
      setResults(await searchNpmPackages(query));
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : "npm search failed.");
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="cs-plugin-settings">
      <h3>Detected processors</h3>
      <p className="cs-plugin-desc">
        {detected.activeProcessors.length
          ? detected.activeProcessors.map(id => getProcessor(id)?.name ?? id).join(" · ")
          : "Plain HTML / CSS / JavaScript"}
      </p>

      <h3>npm packages</h3>
      {undeclared.length > 0 && (
        <div className="cs-plugin-presets" role="group" aria-label="Undeclared imports">
          {undeclared.map(pkg => (
            <button type="button" key={pkg} onClick={() => addPackage(pkg)}>
              + Add {pkg}
            </button>
          ))}
        </div>
      )}
      {project.packages.length > 0 && (
        <div className="cs-plugin-presets">
          {project.packages.map(pkg => (
            <button type="button" key={pkg} onClick={() => removePackage(pkg)} aria-label={`Remove ${pkg}`}>
              {pkg} ×
            </button>
          ))}
        </div>
      )}
      <form className="cs-resource-row" onSubmit={runSearch}>
        <input
          type="search"
          placeholder="Search npm packages (e.g. canvas-confetti)"
          aria-label="Search npm packages"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
        <button type="submit" disabled={searching}>{searching ? "Searching…" : "Search"}</button>
      </form>
      {nodeWarnings.length > 0 && (
        <p role="status" className="cs-plugin-error">
          Node-only built-ins detected ({nodeWarnings.map(w => `${w.file}: ${w.module}`).join(", ")}); browser previews cannot execute Node.js system APIs.
        </p>
      )}
      {searchError && <p role="alert" className="cs-plugin-error">{searchError}</p>}
      {results.length > 0 && (
        <div className="cs-plugin-section">
          {results.map(item => (
            <div className="cs-plugin-card-header" key={item.name}>
              <strong>{item.name}@{item.version}</strong>
              <small>{item.description.slice(0, 60)}</small>
              <button type="button" onClick={() => addPackage(`${item.name}@${item.version}`)}>Add</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
