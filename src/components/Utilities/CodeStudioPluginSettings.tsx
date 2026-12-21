"use client";

import React, { useState } from "react";
import { RuniumSelect } from "./RuniumSelect";
import {
  createPluginEntry,
  getVettedPlugin,
  MAX_PLUGINS_PER_PIPELINE,
  PLAYGROUND_PLUGIN_PRESETS,
  validatePluginEntry,
  VETTED_PLUGINS,
  type PlaygroundPluginConfig,
  type PlaygroundPluginEntry,
  type PlaygroundPluginKind,
  type PluginOptionDescriptor,
} from "./playgroundPlugins";

function PluginOptionControl({
  entry,
  field,
  onChange,
  onError,
}: {
  entry: PlaygroundPluginEntry;
  field: PluginOptionDescriptor;
  onChange: (nextOptions: Record<string, unknown>) => void;
  onError: (message: string) => void;
}) {
  const value = entry.options[field.key];
  const [mapDraft, setMapDraft] = useState(() =>
    field.type === "stringMap" && value && typeof value === "object" ? JSON.stringify(value) : "",
  );

  const commit = (nextValue: unknown) => {
    const nextOptions = { ...entry.options };
    if (nextValue === undefined) delete nextOptions[field.key];
    else nextOptions[field.key] = nextValue;
    try {
      const validated = validatePluginEntry({ ...entry, options: nextOptions });
      onError("");
      onChange(validated.options);
    } catch (error) {
      onError(error instanceof Error ? error.message : "Invalid plugin option.");
    }
  };

  if (field.type === "boolean") {
    return (
      <label className="cs-plugin-option-check">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={e => commit(e.target.checked)}
        />
        <span>{field.label}</span>
      </label>
    );
  }

  if (field.type === "select") {
    return (
      <label className="cs-plugin-option">
        <span>{field.label}</span>
        <RuniumSelect
          value={typeof value === "string" ? value : field.choices[0]?.value ?? ""}
          onChange={e => commit(e.target.value)}
        >
          {field.choices.map(choice => (
            <option key={choice.value} value={choice.value}>{choice.label}</option>
          ))}
        </RuniumSelect>
      </label>
    );
  }

  if (field.type === "number") {
    return (
      <label className="cs-plugin-option">
        <span>{field.label}</span>
        <input
          type="number"
          min={field.min}
          max={field.max}
          step={field.step ?? 1}
          value={typeof value === "number" ? value : field.min ?? 0}
          onChange={e => {
            const parsed = Number(e.target.value);
            if (Number.isFinite(parsed)) commit(parsed);
          }}
        />
      </label>
    );
  }

  if (field.type === "stringMap") {
    return (
      <label className="cs-plugin-option cs-wide">
        <span>{field.label}</span>
        <input
          type="text"
          placeholder={field.placeholder}
          value={mapDraft}
          onChange={e => setMapDraft(e.target.value)}
          onBlur={() => {
            const trimmed = mapDraft.trim();
            if (!trimmed) { commit(undefined); return; }
            try {
              const parsed = JSON.parse(trimmed);
              commit(parsed);
            } catch {
              onError(`Invalid JSON for ${field.label}.`);
            }
          }}
        />
      </label>
    );
  }

  return (
    <label className="cs-plugin-option">
      <span>{field.label}</span>
      <input
        type="text"
        placeholder={field.placeholder}
        value={typeof value === "string" ? value : ""}
        onChange={e => commit(e.target.value)}
      />
    </label>
  );
}

function PluginPipelineSection({
  kind,
  title,
  labelPrefix,
  search,
  entries,
  onChange,
  onError,
}: {
  kind: PlaygroundPluginKind;
  title: string;
  labelPrefix: string;
  search: string;
  entries: PlaygroundPluginEntry[];
  onChange: (next: PlaygroundPluginEntry[]) => void;
  onError: (message: string) => void;
}) {
  const available = VETTED_PLUGINS.filter(plugin => plugin.kind === kind && `${plugin.label} ${plugin.description} ${plugin.id}`.toLowerCase().includes(search.toLowerCase()));
  const [selectedId, setSelectedId] = useState(available[0]?.id ?? "");

  const addPlugin = () => {
    if (!selectedId) return;
    if (entries.length >= MAX_PLUGINS_PER_PIPELINE) {
      onError(`Maximum of ${MAX_PLUGINS_PER_PIPELINE} ${kind} plugins reached.`);
      return;
    }
    try {
      const next = createPluginEntry(selectedId);
      onError("");
      onChange([...entries, next]);
    } catch (error) {
      onError(error instanceof Error ? error.message : "Could not add plugin.");
    }
  };

  const move = (index: number, direction: number) => {
    const target = index + direction;
    if (target < 0 || target >= entries.length) return;
    const next = [...entries];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div className="cs-plugin-section">
      <h4>{title}</h4>
      <div className="cs-resource-row">
        <RuniumSelect
          aria-label={labelPrefix ? `${title} file Block choice` : `Select ${kind === "babel" ? "Babel" : "PostCSS"} plugin`}
          value={selectedId}
          onChange={e => setSelectedId(e.target.value)}
        >
          {available.map(plugin => (
            <option key={plugin.id} value={plugin.id}>
              {plugin.label} ({plugin.packageName})
            </option>
          ))}
        </RuniumSelect>
        <button
          type="button"
          onClick={addPlugin}
          aria-label={labelPrefix ? `Add ${title} file Block` : `Add ${kind === "babel" ? "Babel" : "PostCSS"} plugin`}
        >
          Add plugin
        </button>
      </div>
      {entries.length === 0 && <p className="cs-plugin-empty">No {kind === "babel" ? "Babel" : "PostCSS"} plugins configured.</p>}
      {entries.map((entry, index) => {
        const def = getVettedPlugin(entry.pluginId);
        const label = def?.label ?? entry.pluginId;
        return (
          <div className="cs-plugin-card" key={entry.id}>
            <div className="cs-plugin-card-header">
              <label className="cs-plugin-toggle">
                <input
                  type="checkbox"
                  aria-label={`Enable ${label}`}
                  checked={entry.enabled}
                  onChange={e => onChange(entries.map(item => item.id === entry.id ? { ...item, enabled: e.target.checked } : item))}
                />
                <strong>{label}</strong>
              </label>
              <small>{def?.packageName ?? entry.pluginId}</small>
              <button
                type="button"
                onClick={() => move(index, -1)}
                disabled={index === 0}
                aria-label={`Move ${label} up`}
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => move(index, 1)}
                disabled={index === entries.length - 1}
                aria-label={`Move ${label} down`}
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => onChange(entries.filter(item => item.id !== entry.id))}
                aria-label={`Remove ${label}`}
              >
                ×
              </button>
            </div>
            {def?.description && <p className="cs-plugin-desc">{def.description}</p>}
            {def && def.optionFields.length > 0 && (
              <div className="cs-plugin-options">
                {def.optionFields.map(field => (
                  <PluginOptionControl
                    key={field.key}
                    entry={entry}
                    field={field}
                    onError={onError}
                    onChange={nextOptions => onChange(entries.map(item => item.id === entry.id ? { ...item, options: nextOptions } : item))}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function CodeStudioPluginSettings({
  plugins,
  onChange,
  title = "Babel & PostCSS plugins",
  kind,
}: {
  plugins: PlaygroundPluginConfig;
  onChange: (next: PlaygroundPluginConfig) => void;
  title?: string;
  kind?: PlaygroundPluginKind;
}) {
  const [pluginError, setPluginError] = useState("");
  const [search, setSearch] = useState("");
  const labelPrefix = kind ? `${title}: ` : "";

  const applyPreset = (presetId: string) => {
    const preset = PLAYGROUND_PLUGIN_PRESETS.find(item => item.id === presetId);
    if (!preset) return;
    setPluginError("");
    onChange({
      babel: preset.babel.map(item => createPluginEntry(item.pluginId, item)),
      postcss: preset.postcss.map(item => createPluginEntry(item.pluginId, item)),
    });
  };

  return (
    <div className="cs-plugin-settings">
      <h3>{title}</h3>
      <p className="cs-plugin-desc">
        Approved browser-compatible plugins run in isolated Web Workers (5s timeout, no network or filesystem access).
      </p>
      <input type="search" aria-label={`${labelPrefix}Search Blocks`} placeholder="Search Blocks" value={search} onChange={event => setSearch(event.target.value)} />
      {!kind && <div className="cs-plugin-presets" role="group" aria-label="Plugin presets">
        {PLAYGROUND_PLUGIN_PRESETS.filter(preset => `${preset.label} ${preset.description}`.toLowerCase().includes(search.toLowerCase())).map(preset => (
          <button
            type="button"
            key={preset.id}
            title={preset.description}
            onClick={() => applyPreset(preset.id)}
          >
            Preset: {preset.label}
          </button>
        ))}
        {(plugins.babel.length > 0 || plugins.postcss.length > 0) && (
          <button
            type="button"
            onClick={() => { setPluginError(""); onChange({ babel: [], postcss: [] }); }}
          >
            Clear plugins
          </button>
        )}
      </div>}
      {pluginError && <p role="alert" className="cs-plugin-error">{pluginError}</p>}
      {(!kind || kind === "babel") && <PluginPipelineSection
        kind="babel"
        title="Babel plugins"
        labelPrefix={labelPrefix}
        search={search}
        entries={plugins.babel}
        onError={setPluginError}
        onChange={babel => onChange({ ...plugins, babel })}
      />}
      {(!kind || kind === "postcss") && <PluginPipelineSection
        kind="postcss"
        title="Custom PostCSS plugins"
        labelPrefix={labelPrefix}
        search={search}
        entries={plugins.postcss}
        onError={setPluginError}
        onChange={postcss => onChange({ ...plugins, postcss })}
      />}
    </div>
  );
}
