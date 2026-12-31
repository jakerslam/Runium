import React, { useEffect } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
export function sameProjectFileSnapshot(left: SandboxProject["files"], right: SandboxProject["files"]) {
  return left.length === right.length && left.every(file => {
    const match = right.find(candidate => candidate.id === file.id);
    return match?.name === file.name && match.content === file.content;
  });
}
const PREVIEW_INACTIVE_SUSPEND_MS = 10 * 60 * 1000;
export function PreviewInactivityGuard({ visible, onSuspend, children }: { visible: boolean; onSuspend: () => void; children: React.ReactNode }) {
  useEffect(() => {
    if (visible) return;
    const timeout = window.setTimeout(onSuspend, PREVIEW_INACTIVE_SUSPEND_MS);
    return () => window.clearTimeout(timeout);
  }, [visible, onSuspend]);
  return <>{children}</>;
}
