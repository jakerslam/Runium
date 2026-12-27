export function summarizeAgentPreview(result: Record<string, unknown>) {
  const children = Array.isArray(result.children) ? result.children.slice(0, 30).map((child: { tag?: string } | null) => ({ tag: typeof child?.tag === "string" ? child.tag.slice(0, 40) : "" })) : [];
  const rect = result.rect && typeof result.rect === "object" ? result.rect as Record<string, unknown> : {};
  const bounds = Object.fromEntries(["x", "y", "width", "height"].flatMap(key => typeof rect[key] === "number" && Number.isFinite(rect[key]) ? [[key, rect[key]]] : []));
  return { tag: typeof result.tag === "string" ? result.tag.slice(0, 40) : "", text: typeof result.text === "string" ? result.text.slice(0, 240) : "", children, rect: bounds, error: typeof result.error === "string" ? result.error.slice(0, 200) : undefined };
}

export function createAgentPreviewInspector(
  nativeActive: () => boolean,
  previewAvailable: () => boolean,
  inspect: (selector?: string) => Promise<Record<string, unknown>>,
) {
  return async (selector?: string) => {
    if (nativeActive()) throw new Error("Native previews are unavailable to agents.");
    if (!previewAvailable()) throw new Error("Start the paired project preview first.");
    return summarizeAgentPreview(await inspect(selector || "body"));
  };
}
