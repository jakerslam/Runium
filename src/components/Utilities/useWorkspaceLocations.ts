import { useRef } from "react";
import { WorkbenchLocationHistory, type WorkbenchLocation } from "../../runtime/proWorkbenchNavigation";

type File = { id: string; content: string };
type Selection = WorkbenchLocation & { id: number };

export function useWorkspaceLocations({ projectId, files, activeFile, cursor, openFile, select }: {
  projectId: string; files: File[]; activeFile: File; cursor: { ln: number; col: number };
  openFile: (id: string) => void; select: (selection: Selection) => void;
}) {
  const histories = useRef(new Map<string, WorkbenchLocationHistory>());
  const lastEdits = useRef(new Map<string, WorkbenchLocation>());
  const symbolOrigin = useRef<WorkbenchLocation | undefined>(undefined);
  const symbolHistory = histories.current.get(projectId) ?? new WorkbenchLocationHistory();
  histories.current.set(projectId, symbolHistory);
  const openLocation = (location: WorkbenchLocation) => {
    const file = files.find(item => item.id === location.fileId);
    if (!file) return;
    const from = Math.max(0, Math.min(location.from, file.content.length));
    const to = Math.max(from, Math.min(location.to, file.content.length));
    openFile(file.id);
    select({ fileId: file.id, from, to, id: Date.now() });
  };
  const jumpToSymbol = (location: WorkbenchLocation, origin?: WorkbenchLocation) => {
    if (!files.some(file => file.id === location.fileId)) return;
    if (origin && files.some(file => file.id === origin.fileId)) symbolHistory.record(origin);
    symbolHistory.record(location);
    openLocation(location);
  };
  const currentLocation = (): WorkbenchLocation => {
    const lines = activeFile.content.split("\n");
    const from = lines.slice(0, cursor.ln - 1).reduce((n, line) => n + line.length + 1, 0) + cursor.col - 1;
    return { fileId: activeFile.id, from, to: from };
  };
  const locationCommands = {
    "last-edit": () => { const location = lastEdits.current.get(projectId); if (location) openLocation(location); },
    "symbol-back": () => { const location = symbolHistory.move(-1); if (location) openLocation(location); },
    "symbol-forward": () => { const location = symbolHistory.move(1); if (location) openLocation(location); },
  };
  const locationUnavailable = {
    "last-edit": lastEdits.current.has(projectId) ? "" : "No edit in this session",
    "symbol-back": symbolHistory.canBack ? "" : "No previous symbol location",
    "symbol-forward": symbolHistory.canForward ? "" : "No next symbol location",
  };
  return { symbolOrigin, lastEdits, openLocation, jumpToSymbol, currentLocation, locationCommands, locationUnavailable };
}
