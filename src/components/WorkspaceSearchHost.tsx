import { useCallback, useEffect, useState } from "react";
import { WorkspaceSearch } from "./WorkspaceSearch";
import { loadWorkspaceSearchEntries, staticWorkspaceSearchEntries, WORKSPACE_SESSION_TARGET_KEY } from "../runtime/workspaceSearchSources";
import type { WorkspaceSearchTarget } from "../runtime/workspaceSearch";

export function WorkspaceSearchHost({ open, setOpen, currentProjectId }: {
  open: boolean;
  setOpen: (open: boolean) => void;
  currentProjectId?: string;
}) {
  const [entries, setEntries] = useState(staticWorkspaceSearchEntries);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const refresh = () => {
      setLoading(true);
      setError("");
      void loadWorkspaceSearchEntries().then(next => { if (!cancelled) setEntries(next); })
        .catch(() => { if (!cancelled) { setEntries(staticWorkspaceSearchEntries()); setError("Local workspace records could not be loaded. Pages and actions remain available."); } })
        .finally(() => { if (!cancelled) setLoading(false); });
    };
    refresh();
    window.addEventListener("runium:search-pulls-changed", refresh);
    return () => { cancelled = true; window.removeEventListener("runium:search-pulls-changed", refresh); };
  }, [open]);
  const openSearch = useCallback(() => setOpen(true), [setOpen]);
  const navigate = (target: WorkspaceSearchTarget) => {
    let hash: string;
    if (target.category === "Projects") hash = "#/studio/" + encodeURIComponent(target.id);
    else if (target.category === "Sessions" && target.projectId) {
      try { sessionStorage.setItem(WORKSPACE_SESSION_TARGET_KEY, JSON.stringify({ projectId: target.projectId, sessionId: target.id })); }
      catch { return; }
      hash = "#/studio/" + encodeURIComponent(target.projectId);
      if (location.hash === hash) {
        window.dispatchEvent(new Event("runium:workspace-search-open-session"));
        return;
      }
    } else if (target.category === "Tasks") hash = "#/home/development/task/" + encodeURIComponent(target.id);
    else if (target.category === "Pull requests" && target.projectId) hash = "#/home/development/pr/" + encodeURIComponent(target.projectId) + "/" + encodeURIComponent(target.id);
    else if (target.category === "Actions") hash = "#/home/new";
    else if (target.id.startsWith("setting:")) {
      const [, tab, id] = target.id.split(":");
      hash = "#/home/settings/" + encodeURIComponent(tab ?? "profile") + "/" + encodeURIComponent(id ?? "");
    } else hash = "#/home/" + target.id;
    if (location.hash !== hash) location.hash = hash;
  };
  return <WorkspaceSearch open={open} onOpen={openSearch} onClose={() => setOpen(false)}
    entries={entries} onNavigate={navigate} currentProjectId={currentProjectId} loading={loading} error={error} />;
}
