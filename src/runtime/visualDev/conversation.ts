import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualHtml, type VisualRef } from "./html";
import { applyVisualEdits, planVisualEdit, type VisualRequest } from "./operations";
import { planVisualBatch } from "./batch";

export type VisualConversationSelection = { projectRevision: string; keys: string[] };

/** Plan only against the explicitly attached, immutable selection. No source is written here. */
export async function proposeConversationVisualEdits(project: SandboxProject, fileId: string, selection: VisualConversationSelection, response: string) {
  const raw = response.trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i, "$1");
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!parsed || typeof parsed !== "object" || !("visualEdits" in parsed)) return null;
  const requests = parsed.visualEdits;
  if (!Array.isArray(requests) || requests.length !== 1) throw new Error("Propose one visual operation at a time.");
  if (await studioProjectRevisionId(project) !== selection.projectRevision) throw new Error("Project changed. Attach the visual selection again.");
  const file = project.files.find(f => f.id === fileId && !f.unloaded && /\.html?$/i.test(f.name));
  if (!file || !selection.keys.length || selection.keys.length > 20) throw new Error("Select supported authored HTML elements.");
  const map = mapVisualHtml(file.content, { projectId: project.id, fileId, path: file.name, revision: selection.projectRevision, buildId: selection.projectRevision });
  const item = requests[0] as { kind?: unknown; keys?: unknown; property?: unknown; value?: unknown; direction?: unknown; tag?: unknown; text?: unknown };
  if (!item || !Array.isArray(item.keys) || !item.keys.length || item.keys.some(key => typeof key !== "string" || !selection.keys.includes(key)) ||
      new Set(item.keys).size !== item.keys.length) throw new Error("Visual operation must use attached elements.");
  const refs = item.keys.map(key => map.refs.get(key as string));
  if (refs.some(ref => !ref)) throw new Error("Selected source element is unavailable.");
  let request: VisualRequest;
  if (item.kind === "style" && typeof item.property === "string" && typeof item.value === "string")
    request = { kind: "inline", property: item.property, value: item.value };
  else if (item.kind === "text" && typeof item.value === "string") request = { kind: "text", value: item.value };
  else if (item.kind === "duplicate") request = { kind: "duplicate" };
  else if (item.kind === "move" && (item.direction === "up" || item.direction === "down")) request = { kind: "move", direction: item.direction };
  else if (item.kind === "insert" && typeof item.text === "string" && ["p", "h2", "section", "button"].includes(String(item.tag)))
    request = { kind: "insert", tag: item.tag as "p" | "h2" | "section" | "button", text: item.text };
  else throw new Error("Unsupported visual operation.");
  if (refs.length > 1 && request.kind !== "inline") throw new Error("Structural and text operations require one selected element.");
  const targets = refs as VisualRef[];
  const plan = targets.length > 1 ? await planVisualBatch(project, targets, request) : await planVisualEdit(project, targets[0]!, request);
  const next = applyVisualEdits(project, plan.edits);
  const content = next.files.find(f => f.id === file.id)!.content;
  if (content === file.content) throw new Error("The visual operation made no source changes.");
  return { path: file.name, content, impact: plan.impact };
}
