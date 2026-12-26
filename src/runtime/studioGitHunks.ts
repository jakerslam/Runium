import { compareStudioText } from "./codeStudioDiff";

export type StudioTextHunk = { start: number; end: number; removed: string[]; added: string[] };

export function createStudioTextHunks(before: string, after: string): StudioTextHunk[] {
  if (before.length + after.length > 200000) throw new Error("Hunk review exceeds the text limit.");
  const hunks: StudioTextHunk[] = [];
  let position = 0, current: StudioTextHunk | undefined;
  for (const line of compareStudioText(before, after)) {
    if (line.kind === "same") { current = undefined; position++; continue; }
    if (!current) { current = { start: position, end: position, removed: [], added: [] }; hunks.push(current); }
    if (line.kind === "removed") { current.removed.push(line.text); current.end = ++position; }
    else current.added.push(line.text);
  }
  return hunks;
}

export function applyStudioTextHunks(before: string, after: string, selected: number[]): string {
  const hunks = createStudioTextHunks(before, after);
  const choices = new Set(selected);
  if (!choices.size || choices.size !== selected.length || [...choices].some(i => !Number.isInteger(i) || i < 0 || i >= hunks.length)) throw new Error("Select valid hunks.");
  const lines = before ? before.split("\n") : [];
  for (let i = hunks.length - 1; i >= 0; i--) {
    if (!choices.has(i)) continue;
    const hunk = hunks[i]!;
    lines.splice(hunk.start, hunk.end - hunk.start, ...hunk.added);
  }
  return lines.join("\n");
}
