import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";
import type { VisualRef } from "./html";
import type { VisualStyleRule } from "./operations";

/** Bounded, explicitly selected source context for the existing Vibe review flow. */
export function visualContextExcerpt(project: SandboxProject, ref: VisualRef, rules: VisualStyleRule[]): string {
  const file = project.files.find(item => item.id === ref.fileId && item.name === ref.path);
  if (project.id !== ref.projectId || !file || file.unloaded || ref.start < 0 ||
      ref.end > file.content.length || ref.end <= ref.start) throw new Error("Selected source is unavailable.");
  const source = file.content.slice(ref.start, Math.min(ref.end, ref.start + 12000));
  const styles = rules.slice(0, 30).map(rule =>
    rule.path + " · " + (rule.media ? rule.media + " · " : "") + rule.selector + " { " + rule.property + ": " + rule.value + "; }");
  return ("Selected " + ref.tag + " in " + ref.path + "\n" + source +
    (ref.end - ref.start > 12000 ? "\n[Selection truncated]" : "") +
    (styles.length ? "\nMatching authored rules (shared):\n" + styles.join("\n") : "")).slice(0, 20000);
}
