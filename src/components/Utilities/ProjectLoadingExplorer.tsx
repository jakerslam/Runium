import { FileIcon } from "./CodeStudioFileIcon";
import type { SandboxProject } from "./codePlaygroundHelpers";
import "./projectLoadingExplorer.css";

/** Read-only metadata while the workspace loads its source bodies. */
export function ProjectLoadingExplorer({ project }: { project: SandboxProject }) {
  return <div className="cp-ide cp-loading-explorer" data-workspace-mode="advanced" aria-busy="true">
    <aside className="cp-explorer cp-dock-panel" aria-label="Project explorer">
      <div className="cp-explorer-heading"><span>Explorer</span></div>
      <div className="cp-explorer-heading"><strong>{project.name}</strong></div>
      <div className="cp-explorer-tree">
        {project.files.slice(0, 200).map(file => <div className="cp-file-row" key={file.id}>
          <span className="cp-file-btn"><FileIcon name={file.name} /> <span>{file.name}</span></span>
        </div>)}
        {project.files.length > 200 && <p>{project.files.length - 200} more files loading…</p>}
      </div>
    </aside>
    <div role="status">Loading project files…</div>
  </div>;
}
