import { SourceMapGenerator } from "source-map-js";
import type { DecodedSourceMap } from "tailwindcss";

export function serializeTailwindSourceMap(decoded: DecodedSourceMap, outputPath: string): string {
  const generator = new SourceMapGenerator({ file: outputPath });
  for (const mapping of decoded.mappings) {
    const original = mapping.originalPosition;
    if (!original?.source.url) continue;
    generator.addMapping({
      source: original.source.url,
      original: { line: original.line, column: original.column },
      generated: mapping.generatedPosition,
      ...(mapping.name ? { name: mapping.name } : {}),
    });
  }
  for (const source of decoded.sources) {
    if (source.url && source.content !== null) generator.setSourceContent(source.url, source.content);
  }
  return generator.toString();
}

export function inlineTailwindSourceMap(css: string, sourceMap: string): string {
  const bytes = new TextEncoder().encode(sourceMap);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return `${css}\n/*# sourceMappingURL=data:application/json;charset=utf-8;base64,${btoa(binary)} */`;
}
