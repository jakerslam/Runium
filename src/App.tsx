import version from "./version.generated.json";
import { Suspense, lazy } from "react";
import { CodeStudioEmbed } from "./components/Utilities/CodeStudioEmbed";
import "./shell.css";
const Workspace = lazy(() => import("./components/Utilities/CodeStudioWorkspace").then(m => ({ default: m.CodeStudioWorkspace })));
export default function App() {
  const embed = window.location.pathname.replace(/\/$/, "").endsWith("/embed/code-studio");
  return <main className="runium-shell">
    <header className="runium-header"><a href={import.meta.env.BASE_URL}>Runium</a><span>Browser development workspace</span><small title={version.commit}>v{version.version}</small></header>
    <Suspense fallback={<p role="status">Loading Runium…</p>}>{embed ? <CodeStudioEmbed /> : <Workspace />}</Suspense>
  </main>;
}
