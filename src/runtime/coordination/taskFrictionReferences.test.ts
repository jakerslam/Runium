import { describe, expect, it } from "vitest";
import { parseFrictionReference, validateFrictionReferences } from "./taskFrictionReferences";

describe("Runium friction references", () => {
  it("normalizes and deduplicates issue locators", () => {
    const link = parseFrictionReference("https://github.com/jakerslam/Runium/issues/251/");
    expect(link).toEqual({ kind: "runium_friction", issueNumber: 251,
      url: "https://github.com/jakerslam/Runium/issues/251" });
    expect(validateFrictionReferences([link, link])).toEqual([link]);
  });
  it("rejects other hosts, repositories and mismatched issue numbers", () => {
    for (const url of ["https://example.com/issues/1", "https://github.com/other/Runium/issues/1",
      "https://github.com/jakerslam/Runium/issues/0", "javascript:alert(1)"])
      expect(() => parseFrictionReference(url)).toThrow();
    const link = parseFrictionReference("https://github.com/jakerslam/Runium/issues/251");
    expect(() => validateFrictionReferences([{ ...link, issueNumber: 252 }])).toThrow();
  });
});
