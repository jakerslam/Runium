/** Hide generated data URLs from console output while retaining authored locations. */
export function readablePreviewException(text: string, source: string, message?: string): { text: string; fileName?: string } {
  if (!source.startsWith("data:text/javascript")) return { text };
  const match = source.match(/sourceURL%3D(?:runium-local|lycium-sandbox)%2F(.+?)(?:%0A|$)/i);
  let fileName: string | undefined;
  if (match) {
    try { fileName = decodeURIComponent(match[1]!); } catch { /* Invalid source label. */ }
  }
  const clean = text.replace(/data:text\/javascript[^\s]*?(?=:\d+:\d+(?:\)?(?:\n|$))|\s|$)/g, fileName ?? "preview script");
  const heading = message || "Preview script error";
  return { text: clean.startsWith(heading) ? clean : heading + "\n" + clean, fileName };
}
