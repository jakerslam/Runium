"use client";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { inspectProjectAssets, moveReferencedAsset, removeUnreferencedAsset } from "../../runtime/codeStudioAssets";
import { CodeStudioAssetPreview } from "./CodeStudioAssetPreview";
import { useState } from "react";
import { studioAlert, studioConfirm, studioPrompt } from "./RuniumDialog";

export function CodeStudioAssetsPanel({ activeProject, updateProject }: { activeProject: SandboxProject; updateProject: (updater: (project: SandboxProject) => SandboxProject) => void }) {
  const [selected, setSelected] = useState<string[]>([]);
  const inspection = inspectProjectAssets(activeProject);
  if (!inspection.assets.length && !inspection.missing.length) return null;
  const unused = inspection.assets.filter(asset => !asset.references.length);
  const selectedUnused = unused.filter(asset => selected.includes(asset.name));
  return (
      <details className="cp-asset-inspector">
        <summary>Inspect unused assets{unused.length ? ` (${unused.length})` : ""}</summary>
        <p>Literal references only. Dynamic references may not be detected; review before deleting.</p>
        {unused.length > 0 && <button type="button" onClick={async () => {
          if (!selectedUnused.length || !await studioConfirm("Delete selected assets? Dynamic references may still exist. You can undo this operation.", "Delete assets")) return;
          try {
            const next = selectedUnused.reduce((project, asset) => removeUnreferencedAsset(project, asset.name), activeProject);
            updateProject(() => next);
            setSelected([]);
          } catch (error) { void studioAlert(error instanceof Error ? error.message : "Cleanup failed."); }
        }} disabled={!selectedUnused.length}>Delete selected unused assets ({selectedUnused.length})</button>}
        {inspection.assets.map(asset => <div key={asset.name}>
          {!asset.references.length && <label><input type="checkbox" checked={selected.includes(asset.name)}
            onChange={event => { const checked = event.target.checked; setSelected(old => checked ? [...old, asset.name] : old.filter(name => name !== asset.name)); }} />Select {asset.name} for cleanup</label>}
          <strong>{asset.name}</strong> · {asset.bytes} bytes
          <small>{asset.references.length ? "Used by " + asset.references.join(", ") : "No literal references found"}</small>
          <CodeStudioAssetPreview name={asset.name} content={activeProject.files.find(file => file.name === asset.name)?.content ?? ""} />
          <button type="button" onClick={async () => {
            const destination = await studioPrompt("Move asset to project path (references will be updated)", asset.name);
            if (!destination || destination === asset.name) return;
            try { const next = moveReferencedAsset(activeProject, asset.name, destination); updateProject(() => next); }
            catch (error) { void studioAlert(error instanceof Error ? error.message : "Move failed."); }
          }}>Move</button>
          {!asset.references.length && <button type="button" onClick={async () => {
            if (!await studioConfirm("No literal references were found. Dynamic references may still exist. Delete " + asset.name + "?", "Delete asset")) return;
            try { const next = removeUnreferencedAsset(activeProject, asset.name); updateProject(() => next); }
            catch (error) { void studioAlert(error instanceof Error ? error.message : "Delete failed."); }
          }}>Delete</button>}
        </div>)}
        {inspection.missing.map(ref => <p key={ref.from + ref.start}>Missing: {ref.literal} in {ref.from}</p>)}
      </details>
  );
}
