import type { VibeThread } from "./codeStudioVibePresentation";

// Keep received text available for inspection after a stopped or failed stream.
export function interruptVibeResponse(thread: VibeThread): VibeThread {
  const last = thread.messages.at(-1);
  if (last?.role !== "assistant") return thread;
  return last.content.trim()
    ? { ...thread, interrupted: true, updatedAt: Date.now() }
    : { ...thread, messages: thread.messages.slice(0, -2), updatedAt: Date.now() };
}

export function matchesVibeConversation(thread: VibeThread, search: string): boolean {
  const query = search.trim().toLocaleLowerCase();
  return !query || thread.title.toLocaleLowerCase().includes(query) ||
    thread.messages.some(message => message.content.toLocaleLowerCase().includes(query));
}

// Only instruction files in the active file's ancestor directories apply.
export function scopedInstructionPaths(activePath: string): string[] {
  const parts = activePath.replace(/^\.\//, "").split("/");
  if (parts.some(part => !part || part === ".." || part === ".")) return [];
  return Array.from({ length: parts.length }, (_, depth) => [...parts.slice(0, depth), "AGENTS.md"].join("/"));
}
