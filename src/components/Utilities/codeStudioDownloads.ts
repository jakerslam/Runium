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
