import { describe, expect, it } from "vitest";
import { rankCompletionCandidates, selectCompletionContext } from "./studioCompletionContext";
describe("private completion context", () => {
  it("keeps the cursor and suffix while selecting relevant declarations", () => {
    const source = "const unrelated = 1;\nconst user = getUser();\nfunction greet() {\n  return user.na";
    const result = selectCompletionContext(source + "me;", source.length, "javascript", "declarations");
    expect(result.prefix).toContain("const user");
    expect(result.prefix).not.toContain("unrelated");
    expect(result.prefix.endsWith("user.na")).toBe(true);
    expect(result.suffix).toBe("me;");
  });
  it("ranks matching identifiers without duplicating suffix text", () => {
    expect(rankCompletionCandidates("const count = 1; cou", ["counter", "count", "other", "count"], "counter")).toEqual(["count"]);
  });
});
