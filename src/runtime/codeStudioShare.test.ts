import { describe, expect, it } from "vitest";
import { deflateSync, strToU8 } from "fflate";
import { decodeStudioShare, encodeStudioShare } from "./codeStudioShare";

describe("portable project links", () => {
  it("round trips unicode and accepts legacy links", () => {
    const value = { version: 1, project: { name: "Hello 世界", content: "x".repeat(50000) } };
    expect(decodeStudioShare(encodeStudioShare(value))).toEqual(value);
    const old = btoa(encodeURIComponent(JSON.stringify({ version: 1 })));
    expect(decodeStudioShare(old)).toEqual({ version: 1 });
  });
  it("rejects oversized expansion and malformed links", () => {
    const bytes = deflateSync(strToU8("x".repeat(9 * 1024 * 1024)));
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    expect(() => decodeStudioShare("z1." + btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""))).toThrow();
    expect(() => decodeStudioShare("z1.!")).toThrow();
  });
});
