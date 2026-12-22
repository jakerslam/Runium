import { describe, expect, it } from "vitest";
import { SourceMapConsumer } from "source-map-js";
import { inlineTailwindSourceMap, serializeTailwindSourceMap } from "./playgroundTailwindSourceMap";

describe("Tailwind source maps", () => {
  it("serializes browser compiler mappings with original source content", async () => {
    const source = "@theme { --color-brand: #123456; }";
    const encoded = serializeTailwindSourceMap({
      file: "__runium_tailwind_generated__.css",
      sources: [{ url: "runium-project/styles.css", content: source, ignore: false }],
      mappings: [{
        generatedPosition: { line: 1, column: 0 },
        originalPosition: { line: 1, column: 10, source: { url: "runium-project/styles.css", content: source, ignore: false } },
        name: null,
      }],
    }, "__runium_tailwind_generated__.css");
    const consumer = new SourceMapConsumer(JSON.parse(encoded));
    expect(consumer.originalPositionFor({ line: 1, column: 0 })).toMatchObject({ source: "runium-project/styles.css", line: 1, column: 10 });
    expect(consumer.sourceContentFor("runium-project/styles.css")).toBe(source);
  });

  it("embeds valid source maps without truncating UTF-8 data", () => {
    const sourceMap = JSON.stringify({ version: 3, sources: ["café.css"], mappings: "AAAA" });
    const css = inlineTailwindSourceMap(".x { color: red; }", sourceMap);
    const payload = css.match(/base64,([^\s]+) \*\//)?.[1];
    expect(payload).toBeTruthy();
    expect(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(payload!), char => char.charCodeAt(0))))).toEqual(JSON.parse(sourceMap));
  });
});
