import version from "./version.generated.json";
import { Suspense, lazy } from "react";
import "./shell.css";
import { RuniumDialogHost } from "./components/Utilities/RuniumDialog";
const Workspace = lazy(() => import("./components/Utilities/CodeStudioWorkspace").then(m => ({ default: m.CodeStudioWorkspace })));
const ProjectLibrary = lazy(() => import("./components/ProjectLibrary").then(m => ({ default: m.ProjectLibrary })));
const CodeStudioEmbed = lazy(() => import("./components/Utilities/CodeStudioEmbed").then(m => ({ default: m.CodeStudioEmbed })));
function Home() {
  const base = import.meta.env.BASE_URL;
  return <section className="runium-home" aria-labelledby="home-title">
    <div className="runium-home-content">
      <p className="runium-home-eyebrow">Runium</p>
      <h1 id="home-title">Your browser development workspace</h1>
      <p>Build, preview, and manage projects with Simple Dev, Advanced Dev, and Vibe Code.</p>
      <div className="runium-home-actions">
        <a className="runium-home-primary" href={base + "workspace"}>Open workspace</a>
        <a href={base + "projects"}>Project library</a>
      </div>
    </div>
  </section>;
}
export default function App() {
  const base = import.meta.env.BASE_URL;
  const path = window.location.pathname.slice(base.length).replace(/\/$/, "");
  const library = path === "projects";
  const embed = path === "embed/code-studio";
  const home = path === "" || path === "home";
  return <main className="runium-shell">
    <header className="runium-header"><a href={base}>Runium</a><span>Playground · IDE · AI pairing</span><nav aria-label="Main navigation">
      <a className="runium-nav" href={base} aria-current={home ? "page" : undefined}>Home</a>
      <a className="runium-nav" href={base + "projects"} aria-current={library ? "page" : undefined}>Projects</a>
      <a className="runium-nav" href={base + "workspace"} aria-current={path === "workspace" ? "page" : undefined}>Workspace</a>
    </nav><small className="runium-build-id" title={`Commit ${version.commit}`}>v{version.version} · {version.commit.slice(0, 7)}</small></header>
    <Suspense fallback={<p role="status">Loading Runium…</p>}>{home ? <Home /> : library ? <ProjectLibrary /> : embed ? <CodeStudioEmbed /> : <Workspace />}</Suspense>
    <RuniumDialogHost />
  </main>;
}
