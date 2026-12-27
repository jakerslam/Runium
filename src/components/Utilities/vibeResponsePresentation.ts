type DisplayChange = { path: string; op: string };

// This is a display classifier only. Proposal validation and approval remain
// in readVibeProposals and the existing application path.
export function splitVibeResponse(text: string, streaming = false): {
  prose: string; payload?: string; changes?: DisplayChange[]; unrecognizedPayload?: string;
} {
  // Keep malformed legacy proposals inspectable without presenting them as
  // executable changes or allowing them to overwhelm the conversation.
  if (!streaming) {
    const fence = /(?:^|\n)\s*\x60\x60\x60(?:json)?[ \t]*\n([\s\S]*?)\n\s*\x60\x60\x60(?=\s|$)/gi;
    for (const match of text.matchAll(fence)) {
      const body = match[1]!;
      if (!/^\s*\{\s*"changes"\s*:/.test(body)) continue;
      try {
        const parsed = JSON.parse(body) as { changes?: unknown };
        if (!Array.isArray(parsed.changes)) continue;
        const valid = splitVibeResponse(body, true);
        if (valid.changes) {
          return { ...valid, prose: (text.slice(0, match.index) + "\n" + text.slice(match.index! + match[0].length)).trim() };
        }
      } catch { /* Preserve malformed proposal below as read-only text. */ }
      return { prose: (text.slice(0, match.index) + "\n" + text.slice(match.index! + match[0].length)).trim(), unrecognizedPayload: body };
    }
  }
  const starts = [...text.matchAll(/\{\s*"changes"\s*:/g)];
  for (const start of starts.reverse()) {
    const index = start.index!;
    const prefix = text.slice(0, index);
    const fenced = /(?:^|\n)\s*\x60\x60\x60(?:json)?\s*$/i.test(prefix);
    const prose = (fenced ? prefix.replace(/(?:^|\n)\s*\x60\x60\x60(?:json)?\s*$/i, "") : prefix).trim();
    const payload = text.slice(index).trim().replace(fenced ? /\s*\x60\x60\x60$/ : /$^/, "");
    try {
      const value: unknown = JSON.parse(payload);
      if (!value || typeof value !== "object" || !Array.isArray((value as { changes?: unknown }).changes)) continue;
      const changes = (value as { changes: unknown[] }).changes;
      if (!changes.length || !changes.every(item => {
        if (!item || typeof item !== "object") return false;
        const change = item as { path?: unknown; op?: unknown; content?: unknown; to?: unknown; packageName?: unknown };
        const op = change.op ?? "write";
        if (typeof change.path !== "string" && !(typeof change.packageName === "string" && (op === "package-add" || op === "package-remove"))) return false;
        return op === "write" ? typeof change.content === "string" :
          op === "replace" ? typeof (change as { oldText?: unknown }).oldText === "string" && typeof (change as { newText?: unknown }).newText === "string" :
          op === "rename" ? typeof change.to === "string" : ["delete", "package-add", "package-remove"].includes(String(op));
      })) continue;
      return { prose, payload, changes: changes.map(item => {
        const change = item as { path?: string; op?: string; packageName?: string };
        return { path: change.path ?? change.packageName!, op: change.op ?? "write" };
      }) };
    } catch { /* Incomplete or ordinary JSON remains plain text after streaming. */ }
    if (streaming) return { prose };
  }
  return { prose: text.trim() };
}
