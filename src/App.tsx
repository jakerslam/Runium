import version from "./version.generated.json";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { FeedbackDialog, installFeedbackErrorContext, setFeedbackView } from "./components/FeedbackDialog";
import "./shell.css";
import { RuniumDialogHost } from "./components/Utilities/RuniumDialog";
const Workspace = lazy(() => import("./components/Utilities/CodeStudioWorkspace").then(m => ({ default: m.CodeStudioWorkspace })));
const ProjectLibrary = lazy(() => import("./components/ProjectLibrary").then(m => ({ default: m.ProjectLibrary })));
const CodeStudioEmbed = lazy(() => import("./components/Utilities/CodeStudioEmbed").then(m => ({ default: m.CodeStudioEmbed })));
function route() {
  const hash = location.hash;
  const studio = /^#\/studio\/([^/]+)$/.exec(hash);
  if (studio) {
    try { localStorage.setItem("lycium.code-studio.active-project.v1", decodeURIComponent(studio[1]!)); } catch { /* storage may be unavailable */ }
  }
  const path = location.pathname.replace(/\/$/, "");
  return { home: hash.startsWith("#/home/") || (!hash && path.endsWith("/projects")), studio: studio?.[1] ?? "", embed: path.endsWith("/embed/code-studio") };
}
export default function App() {
  const [current, setCurrent] = useState(route);
  const previousUrl = useRef(location.href);
  useEffect(installFeedbackErrorContext, []);
  useEffect(() => {
    const change = async () => {
      const next = route();
      if (next.home && !current.home && !current.embed) {
        let handled = false;
        const allowed = await new Promise<boolean>(resolve => {
          const detail = { resolve, handled: () => { handled = true; } };
          window.dispatchEvent(new CustomEvent("runium:leave-studio", { detail }));
          if (!handled) resolve(true);
        });
        if (!allowed) { history.replaceState(null, "", previousUrl.current); return; }
      }
      previousUrl.current = location.href;
      setCurrent(next);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, [current]);
  useEffect(() => { if (current.home) setFeedbackView("Projects"); }, [current.home]);
  return <main className="runium-shell">
    {!current.home && <header className="runium-header"><a href="#/home/library">Runium</a><span>Playground · IDE · AI pairing</span><a className="runium-nav" href="#/home/library">Projects</a><a className="runium-nav" href="#/home/overview">Home</a><FeedbackDialog /><small className="runium-build-id" title={"Commit " + version.commit}>v{version.version} · {version.commit.slice(0, 7)}</small></header>}
    <Suspense fallback={<p role="status">Loading Runium…</p>}>{current.home ? <ProjectLibrary /> : current.embed ? <CodeStudioEmbed /> : <Workspace key={current.studio || "legacy"} />}</Suspense>
    <RuniumDialogHost />
  </main>;
}
