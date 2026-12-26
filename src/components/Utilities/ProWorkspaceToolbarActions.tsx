import { Command, Search } from "lucide-react";

export function ProWorkspaceToolbarActions({ onWorkflows, onQuickOpen }: {
  onWorkflows: () => void;
  onQuickOpen: (mode: "files" | "commands", trigger: HTMLButtonElement) => void;
}) {
  return <div className="rn-advanced-actions" role="group" aria-label="Pro Dev commands">
    <button type="button" className="cp-btn" aria-label="Workflows" title="Development Workflows" onClick={onWorkflows}><span>Workflows</span></button>
    <button type="button" className="cp-btn" aria-label="Open file" title="Open file · Ctrl/Cmd+P" onClick={event => onQuickOpen("files", event.currentTarget)}><Search size={13} aria-hidden="true" /><span>Open file</span></button>
    <button type="button" className="cp-btn" aria-label="Command palette" title="Command palette · Ctrl/Cmd+Shift+P" onClick={event => onQuickOpen("commands", event.currentTarget)}><Command size={13} aria-hidden="true" /><span>Command palette</span></button>
  </div>;
}
