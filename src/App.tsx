import version from "./version.generated.json";
import { Suspense, lazy, useEffect } from "react";
import { FeedbackDialog, installFeedbackErrorContext, setFeedbackView } from "./components/FeedbackDialog";
import "./shell.css";
import { RuniumDialogHost } from "./components/Utilities/RuniumDialog";
const Workspace = lazy(() => import("./components/Utilities/CodeStudioWorkspace").then(m => ({ default: m.CodeStudioWorkspace })));
const ProjectLibrary = lazy(() => import("./components/ProjectLibrary").then(m => ({ default: m.ProjectLibrary })));
const CodeStudioEmbed = lazy(() => import("./components/Utilities/CodeStudioEmbed").then(m => ({ default: m.CodeStudioEmbed })));
export default function App() {
  useEffect(installFeedbackErrorContext, []);
  const library = window.location.pathname.replace(/\/$/, "").endsWith("/projects");
  useEffect(() => { if (library) setFeedbackView("Projects"); }, [library]);
  const embed = window.location.pathname.replace(/\/$/, "").endsWith("/embed/code-studio");
  return <main className="runium-shell">
    <header className="runium-header"><a href={import.meta.env.BASE_URL}>Runium</a><span>Playground · IDE · AI pairing</span><a className="runium-nav" href={import.meta.env.BASE_URL + "projects"}>Projects</a><a className="runium-nav" href={import.meta.env.BASE_URL}>Workspace</a><FeedbackDialog /><small className="runium-build-id" title={`Commit ${version.commit}`}>v{version.version} · {version.commit.slice(0, 7)}</small></header>
    <Suspense fallback={<p role="status">Loading Runium…</p>}>{library ? <ProjectLibrary /> : embed ? <CodeStudioEmbed /> : <Workspace />}</Suspense>
    <RuniumDialogHost />
  </main>;
}
