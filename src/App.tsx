import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { installFeedbackErrorContext, setFeedbackView } from "./components/FeedbackDialog";
import "./shell.css";
import { ArchiveDownloadDialog } from "./components/Utilities/ArchiveDownloadDialog";
import { RuniumDialogHost } from "./components/Utilities/RuniumDialog";
import { WorkspaceSearchHost } from "./components/WorkspaceSearchHost";
import { WORKSPACE_SESSION_TARGET_KEY } from "./runtime/workspaceSearchSources";
import { RuniumSpinner } from "./components/Utilities/RuniumSpinner";
import { applyThemePreferences, loadThemePreferences } from "./runtime/themePreferences";
const Workspace = lazy(() => import("./components/Utilities/CodeStudioWorkspace").then(m => ({ default: m.CodeStudioWorkspace })));
const ProjectLibrary = lazy(() => import("./components/ProjectLibrary").then(m => ({ default: m.ProjectLibrary })));
const CodeStudioEmbed = lazy(() => import("./components/Utilities/CodeStudioEmbed").then(m => ({ default: m.CodeStudioEmbed })));
const PublicProfile = lazy(() => import("./components/PublicProfile").then(m => ({ default: m.PublicProfile })));
const AccountOnboarding = lazy(() => import("./components/AccountOnboarding").then(m => ({ default: m.AccountOnboarding })));
const HomeAccountInvitation = lazy(() => import("./components/AccountIdentity").then(m => ({ default: m.HomeAccountInvitation })));
function isInitialHomeEntry() {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  return location.pathname.replace(/\/$/, "") === base && (!location.hash || location.hash === "#/home/overview");
}
function route() {
  const hash = location.hash;
  const studio = /^#\/studio\/([^/]+)$/.exec(hash);
  let studioId = "";
  try { studioId = studio ? decodeURIComponent(studio[1]!) : ""; } catch { /* Invalid URL encoding. */ }
  const path = location.pathname.replace(/\/$/, "");
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const publicHandle = path.startsWith(base + "/@") ? path.slice(base.length + 2) : null;
  const embed = path.endsWith("/embed/code-studio");
  const home = hash.startsWith("#/home/") || (!hash && (path === base || path.endsWith("/projects")));
  return { home, studio: studioId, embed, publicHandle };
}
function activateStudioRoute(studio: string) {
  if (!studio) return;
  try { localStorage.setItem("lycium.code-studio.active-project.v1", studio); } catch { /* storage may be unavailable */ }
}
function canonicalizeHome() {
  if (location.hash === "#/home/overview") {
    history.replaceState(null, "", import.meta.env.BASE_URL);
  }
}
export default function App() {
  const [current, setCurrent] = useState(route);
  const [inviteAccount, setInviteAccount] = useState(isInitialHomeEntry);
  const previousUrl = useRef(location.href);
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => { activateStudioRoute(current.studio); }, []);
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
    const change = async (event: HashChangeEvent) => {
      // Only the initial home entry invites sign-in. Internal navigation never reopens it.
      // OAuth location cleanup dispatches a synthetic event, which is not navigation.
      if (event.isTrusted) setInviteAccount(false);
      const next = route();
      if (!current.home && !current.embed && current.studio && (next.home || next.studio !== current.studio)) {
        let handled = false;
        const allowed = await new Promise<boolean>(resolve => {
          const detail = { resolve, handled: () => { handled = true; } };
          window.dispatchEvent(new CustomEvent("runium:leave-studio", { detail }));
          if (!handled) resolve(true);
        });
        if (!allowed) {
          history.replaceState(null, "", previousUrl.current);
          try { sessionStorage.removeItem(WORKSPACE_SESSION_TARGET_KEY); } catch { /* optional navigation intent */ }
          return;
        }
      }
      activateStudioRoute(next.studio);
      canonicalizeHome();
      previousUrl.current = location.href;
      setCurrent(next);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, [current]);
  useEffect(() => { if (current.home) setFeedbackView("Projects"); }, [current.home]);
  return <main className="runium-shell">
    <Suspense fallback={<RuniumSpinner fullHeight label="Loading Runium…" />}>{current.publicHandle !== null ? <PublicProfile username={current.publicHandle} /> : current.home ? <ProjectLibrary onSearchWorkspace={() => setSearchOpen(true)} /> : current.embed ? <CodeStudioEmbed /> : <Workspace key={current.studio || "legacy"} />}</Suspense>
    {!current.embed && current.publicHandle === null && <WorkspaceSearchHost open={searchOpen} setOpen={setSearchOpen} currentProjectId={current.studio || undefined} />}
    {current.home && current.publicHandle === null && <Suspense fallback={null}><AccountOnboarding /></Suspense>}
    {current.home && inviteAccount && <Suspense fallback={null}><HomeAccountInvitation onDismiss={() => setInviteAccount(false)} /></Suspense>}
    <ArchiveDownloadDialog />
    <RuniumDialogHost />
  </main>;
}
