import { describe, expect, it } from "vitest";
import { readStudioSnippets, studioSnippetTemplate, STUDIO_SNIPPET_FILE, STUDIO_SNIPPET_STARTER } from "./studioSnippets";

describe("project snippets", () => {
  it("reads portable language-scoped snippets and preserves numbered stops", () => {
    const files = [{ name: STUDIO_SNIPPET_FILE, content: STUDIO_SNIPPET_STARTER }];
    expect(readStudioSnippets(files, "src/app.ts").map(item => item.prefix)).toEqual(["log"]);
    expect(readStudioSnippets(files, "app.py").map(item => item.prefix)).toEqual(["defn"]);
    expect(studioSnippetTemplate("function ${1:name}() { return $2; }$0")).toBe("function ${1:name}() \\{ return ${2}; \\}${0}");
  });
  it("rejects unsupported variables, malformed JSON and oversized snippets", () => {
    expect(studioSnippetTemplate("${TM_FILENAME}")).toBeNull();
    expect(studioSnippetTemplate("x".repeat(16_385))).toBeNull();
    expect(readStudioSnippets([{ name: STUDIO_SNIPPET_FILE, content: "{" }], "app.js")).toEqual([]);
    expect(readStudioSnippets([{ name: STUDIO_SNIPPET_FILE, content: JSON.stringify({ bad: { prefix: "bad", body: 1 } }) }], "app.js")).toEqual([]);
  });
});
