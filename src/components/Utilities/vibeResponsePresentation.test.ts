import { describe, expect, it } from "vitest";
import { splitVibeResponse } from "./vibeResponsePresentation";

describe("Vibe response presentation", () => {
  it("separates a fenced proposal without modifying its contents", () => {
    const payload = JSON.stringify({ changes: [{ op: "write", path: "src/a.ts", content: 'const x = { nested: true };' }] });
    expect(splitVibeResponse("Ready.\n\n```json\n" + payload + "\n```")).toEqual({
      prose: "Ready.", payload, changes: [{ op: "write", path: "src/a.ts" }],
    });
  });
  it("keeps ordinary and malformed JSON visible after completion", () => {
    for (const text of ['Example: {"changes": ["hello"]}', 'Example: {"changes":', '{"other": 1}']) {
      expect(splitVibeResponse(text)).toEqual({ prose: text });
    }
  });
  it("hides an incomplete proposal while streaming and preserves surrounding prose", () => {
    expect(splitVibeResponse('Working.\n```json\n{"changes":[', true)).toEqual({ prose: "Working." });
  });
  it("keeps malformed fenced proposals read-only and preserves surrounding prose", () => {
    const body = '{"changes":[{"path":"a.ts","content":broken}]}';
    expect(splitVibeResponse("Before.\n\x60\x60\x60json\n" + body + "\n\x60\x60\x60\nAfter."))
      .toEqual({ prose: "Before.\n\nAfter.", unrecognizedPayload: body });
  });
  it("separates a valid fenced proposal followed by prose", () => {
    const payload = JSON.stringify({ changes: [{ op: "delete", path: "a.ts" }] });
    expect(splitVibeResponse("Before.\n\x60\x60\x60json\n" + payload + "\n\x60\x60\x60\nAfter."))
      .toEqual({ prose: "Before.\n\nAfter.", payload, changes: [{ op: "delete", path: "a.ts" }] });
  });
  it("recognizes non-write operations only with their required fields", () => {
    expect(splitVibeResponse('{"changes":[{"op":"rename","path":"a","to":"b"}]}').changes).toEqual([{ op: "rename", path: "a" }]);
    expect(splitVibeResponse('{"changes":[{"op":"rename","path":"a"}]}').changes).toBeUndefined();
  });
});
