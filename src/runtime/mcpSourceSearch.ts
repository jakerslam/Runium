/** Return the first matching lines in project order without scanning past the limit.
 * The caller must supply only source files authorized for the current agent. */
export function searchSourceLines(files: readonly { name: string; content: string }[], query: string) {
  const matches: { path: string; line: number }[] = [];
  for (const file of files) {
    const lines = file.content.split("\n");
    for (let i = 0; i < lines.length; i++) {
      if (lines[i]!.includes(query)) {
        matches.push({ path: file.name, line: i + 1 });
        if (matches.length === 500) return matches;
      }
    }
  }
  return matches;
}
