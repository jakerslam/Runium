import type { SandboxProject } from "./codePlaygroundHelpers";
import { readProjectForAgent } from "./useProjectBodyLoading";
import { studioAlert } from "./RuniumDialog";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { startArchiveDownload } from "../../runtime/codeStudioArchiveDownload";
export function downloadFile(file: SandboxProject["files"][number]) {
  const blob = file.content.startsWith("data:") ? null : new Blob([file.content], { type: "text/plain;charset=utf-8" });
  const url = blob ? URL.createObjectURL(blob) : file.content;
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name.split("/").at(-1) ?? file.name;
  anchor.click();
  if (blob) window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadArchive(name: string, files: SandboxProject["files"], folderPaths: string[] = []) {
  void startArchiveDownload(name, files, folderPaths);
}


/** Load the complete revision before exporting, including lazy file bodies. */
export async function downloadLoadedProjectArchive(project: SandboxProject, baseline: SandboxProject | null | undefined, folder?: string) {
  try {
    const full = await readProjectForAgent(project, baseline);
    const files = folder ? full.files.filter(file => file.name.startsWith(folder + "/"))
      .map(file => ({ ...file, name: file.name.slice(folder.length + 1) })) : full.files;
    const folders = folder ? (full.folders ?? []).filter(path => path.startsWith(folder + "/"))
      .map(path => path.slice(folder.length + 1)) : full.folders ?? [];
    downloadArchive(folder ?? full.name, files, folders);
  } catch (error) {
    await studioAlert(error instanceof Error ? error.message : "Could not load source for export.");
  }
}
