import { useEffect, useRef, useState, type RefObject } from "react";
import { readFloatingAgentPreferences } from "../../runtime/floatingAgentPreferences";
import { createVibeContextReference, queueVibeContext } from "../../runtime/vibeContextReferences";
import { studioProjectRevisionId } from "../../runtime/codeStudioRevision";
import type { SandboxProject } from "./codePlaygroundHelpers";

type VisualSelection = { projectId: string; fileId: string; label: string; excerpt: string; revision: string; count: number; keys?: string[] };
type SourceSelection = { fileId: string; from: number; to: number; text: string };

export function useFloatingAgent(projectId: string, vibeMode: boolean) {
  const [floatingOpen, setFloatingOpen] = useState(false);
  const [floatingEnabled, setFloatingEnabled] = useState(() => readFloatingAgentPreferences().enabled);
  const [agentSourceSelection, setAgentSourceSelection] = useState<SourceSelection | null>(null);
  const [visualAgentSelection, setVisualAgentSelection] = useState<VisualSelection | null>(null);
  const [floatingState, setFloatingState] = useState("idle");
  const floatingLauncher = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const refresh = () => {
      const enabled = readFloatingAgentPreferences().enabled;
      setFloatingEnabled(enabled);
      if (!enabled) setFloatingOpen(false);
    };
    window.addEventListener("runium-floating-agent-preferences", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("runium-floating-agent-preferences", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  useEffect(() => {
    setFloatingOpen(false); setFloatingState("idle");
    setAgentSourceSelection(null); setVisualAgentSelection(null);
  }, [projectId]);
  useEffect(() => { if (vibeMode) setFloatingOpen(false); }, [vibeMode]);
  const closeFloating = () => {
    setFloatingOpen(false);
    requestAnimationFrame(() => floatingLauncher.current?.focus());
  };
  return { floatingOpen, setFloatingOpen, floatingEnabled, agentSourceSelection, setAgentSourceSelection,
    visualAgentSelection, setVisualAgentSelection, floatingState, setFloatingState, floatingLauncher, closeFloating };
}

export function createFloatingBindings(options: {
  open: boolean; view: string; visualMode: boolean; activeFileId: string; projectId: string;
  projects: RefObject<SandboxProject[]>; activeProjectId: () => string;
  source: SourceSelection | null; visual: VisualSelection | null;
  close: () => void; openVibe: () => void; onState: (state: string) => void; notice: (message: string) => void;
}) {
  const { open, view, visualMode, activeFileId, projectId, projects, activeProjectId, source, visual, close, openVibe, onState, notice } = options;
  return { open, view, fileId: visualMode ? undefined : activeFileId,
    sourceSelection: !visualMode && source?.fileId === activeFileId,
    onAttachSource: async () => {
      const current = projects.current.find(p => p.id === projectId);
      const file = current?.files.find(f => f.id === source?.fileId);
      if (!source || !current || !file || file.content.slice(source.from, source.to) !== source.text) {
        notice("Source selection changed. Select it again."); return;
      }
      const ref = await createVibeContextReference(current, file.id, "selection", "Source selection", source.text).catch(() => null);
      if (activeProjectId() !== current.id) return;
      if (!ref) { notice("This file cannot be attached. Check its size and whether it contains protected data."); return; }
      queueVibeContext(ref);
    },
    visualSelection: visualMode && visual ? { label: visual.label, count: visual.count } : undefined,
    onAttachVisual: async () => {
      if (!visual) return;
      if (visual.count > 1 && !visual.keys?.length) { notice("Select up to 20 authored HTML elements in one page to attach them together."); return; }
      const current = projects.current.find(p => p.id === projectId);
      if (!current || visual.projectId !== current.id || await studioProjectRevisionId(current) !== visual.revision) {
        notice("Visual selection changed. Select the element again."); return;
      }
      const ref = await createVibeContextReference(current, visual.fileId, "visual", visual.label, visual.excerpt).catch(() => null);
      if (activeProjectId() !== current.id) return;
      if (!ref) { notice("This visual selection cannot be attached. Check its source file and select it again."); return; }
      queueVibeContext(visual.keys?.length ? { ...ref, visualSelection: { projectRevision: visual.revision, keys: [...visual.keys] } } : ref);
    },
    onClose: close, onOpenVibe: openVibe, onState
  };
}

export { FloatingAgentLauncher } from "./FloatingAgentLauncher";
