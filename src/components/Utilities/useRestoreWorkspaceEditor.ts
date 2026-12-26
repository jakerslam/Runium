import { useEffect, useRef } from "react";

export function useRestoreWorkspaceEditor(
  view: "simple" | "pro" | "vibe",
  projectId: string,
  restore: () => void,
) {
  const previous = useRef({ view, projectId });
  const latestRestore = useRef(restore);
  latestRestore.current = restore;
  useEffect(() => {
    const last = previous.current;
    previous.current = { view, projectId };
    if (last.projectId === projectId && last.view !== "pro" && view === "pro") latestRestore.current();
  }, [view, projectId]);
}
