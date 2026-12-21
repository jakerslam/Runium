import version from "./version.generated.json";
import { Suspense, lazy } from "react";
import { CodeStudioEmbed } from "./components/Utilities/CodeStudioEmbed";
import "./shell.css";
import { ProjectLibrary } from "./components/ProjectLibrary";
import { RuniumDialogHost } from "./components/Utilities/RuniumDialog";
const Workspace = lazy(() => import("./components/Utilities/CodeStudioWorkspace").then(m => ({ default: m.CodeStudioWorkspace })));
export default function App() {
  const library = window.location.pathname.replace(/\/$/, "").endsWith("/projects");
  const embed = window.location.pathname.replace(/\/$/, "").endsWith("/embed/code-studio");
  return <main className="runium-shell">
    <header className="runium-header"><a href={import.meta.env.BASE_URL}>Runium</a><span>Browser development workspace</span><a className="runium-nav" href={import.meta.env.BASE_URL + "projects"}>Projects</a><a className="runium-nav" href={import.meta.env.BASE_URL}>Workspace</a><small className="runium-build-id" title={`Commit ${version.commit}`}>v{version.version} · {version.commit.slice(0, 7)}</small></header>
    <Suspense fallback={<p role="status">Loading Runium…</p>}>{library ? <ProjectLibrary /> : embed ? <CodeStudioEmbed /> : <Workspace />}</Suspense>
    <RuniumDialogHost />
  </main>;
}
