import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { installFeedbackErrorContext, setFeedbackView } from "./components/FeedbackDialog";
import "./shell.css";
import { RuniumDialogHost } from "./components/Utilities/RuniumDialog";
import { RuniumSpinner } from "./components/Utilities/RuniumSpinner";
import { applyThemePreferences, loadThemePreferences } from "./runtime/themePreferences";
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
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const embed = path.endsWith("/embed/code-studio");
  const home = hash.startsWith("#/home/") || (!hash && (path === base || path.endsWith("/projects")));
  return { home, studio: studio?.[1] ?? "", embed };
}
function canonicalizeHome() {
  if (location.hash === "#/home/overview") {
    history.replaceState(null, "", import.meta.env.BASE_URL);
  }
}
export default function App() {
  const [current, setCurrent] = useState(route);
  const previousUrl = useRef(location.href);
  useEffect(installFeedbackErrorContext, []);
  useEffect(() => { canonicalizeHome(); }, []);
  useEffect(() => {
    const apply = () => applyThemePreferences(loadThemePreferences());
    apply();
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);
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
      canonicalizeHome();
      previousUrl.current = location.href;
      setCurrent(next);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, [current]);
  useEffect(() => { if (current.home) setFeedbackView("Projects"); }, [current.home]);
  return <main className="runium-shell">
    <Suspense fallback={<RuniumSpinner fullHeight label="Loading Runium…" />}>{current.home ? <ProjectLibrary /> : current.embed ? <CodeStudioEmbed /> : <Workspace key={current.studio || "legacy"} />}</Suspense>
    <RuniumDialogHost />
  </main>;
}
