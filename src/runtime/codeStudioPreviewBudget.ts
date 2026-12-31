import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

export const MAX_PREVIEW_SOURCE_BYTES = 2 * 1024 * 1024;
export const MAX_PREVIEW_PROJECT_BYTES = 16 * 1024 * 1024;

/**
 * The browser compiler can read styles, configuration and assets outside the
 * selected entry. Keep the complete project available and bound its size.
 * Markdown stored as editor-only text and data URLs do not compile as source.
 */
export function checkStudioPreviewBudget(project: Pick<SandboxProject, "files">): void {
  const encoder = new TextEncoder();
  let sourceBytes = 0;
  let projectBytes = 0;
  for (const file of project.files) {
    if (file.content.length > MAX_PREVIEW_PROJECT_BYTES - projectBytes) {
      throw new Error("This preview exceeds the 16 MiB total project limit. Reduce the project assets or files.");
    }
    const bytes = encoder.encode(file.content).byteLength;
    projectBytes += bytes;
    if (projectBytes > MAX_PREVIEW_PROJECT_BYTES) {
      throw new Error("This preview exceeds the 16 MiB total project limit. Reduce the project assets or files.");
    }
    const editorOnlyMarkdown = file.lang === "js" && /\.(?:md|markdown)$/i.test(file.name);
    if (!file.content.startsWith("data:") && !editorOnlyMarkdown) sourceBytes += bytes;
    if (sourceBytes > MAX_PREVIEW_SOURCE_BYTES) {
      throw new Error("This preview exceeds the 2 MiB source limit. Reduce the browser source files.");
    }
  }
}
