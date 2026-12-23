import { describe, expect, it } from "vitest";
import { cleanLocalSuggestion, completionPrompt, localContext, validateLocalSuggestion } from "./localCompletionProtocol";

describe("local completion context", () => {
  it("bounds context around the cursor and preserves the suffix", () => {
    const context = localContext("a".repeat(10000) + "b".repeat(10000), 10000, "python", 256);
    expect(context.prefix).toHaveLength(768);
    expect(context.suffix).toHaveLength(256);
    expect(context.language).toBe("python");
    expect(localContext("abc", 2, "js", 5000).tokens).toBe(1024);
  });
  it("uses FIM markers only for models that support them", () => {
    const context = localContext("beforeafter", 6, "js");
    expect(completionPrompt(context, true)).toBe("<fim_prefix>before<fim_suffix>after<fim_middle>");
    expect(completionPrompt(context, false)).toBe("before");
    expect(completionPrompt(context, true, "qwen")).toBe("<|fim_prefix|>before<|fim_suffix|>after<|fim_middle|>");
    expect(localContext("abc", 2, "js", 64).tokens).toBe(64);
  });
  it("removes model markers, control characters and repeated suffixes", () => {
    expect(cleanLocalSuggestion("value + 1);<fim_middle>ignored", ");")).toBe("value + 1);");
    expect(cleanLocalSuggestion("abc suffix", " suffix")).toBe("abc");
    expect(cleanLocalSuggestion("\u202eevil\u0000", "")).toBe("evil");
    expect(cleanLocalSuggestion("  ", "")).toBe("");
  });
  it("suppresses chat wrappers and repeated source lines", () => {
    expect(validateLocalSuggestion("```js", "const value = ")).toBe("");
    expect(validateLocalSuggestion("const value = 1", "const value = ")).toBe("");
    expect(validateLocalSuggestion("1\nother", "const value = ")).toBe("1");
    expect(cleanLocalSuggestion("value<|fim_middle|>extra", "")).toBe("value");
  });
});
