import { describe, expect, it } from "vitest";
import { decodeStudioTextFile, isStudioTextFile, studioBytesToDataUrl, studioDataUrlToBytes, studioMimeType } from "./codeStudioFileContent";

describe("project file content", () => {
  it("preserves UTF-8 BOMs and rejects invalid text bytes", () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, 0x41]);
    expect(new TextEncoder().encode(decodeStudioTextFile(bytes, "index.html"))).toEqual(bytes);
    expect(() => decodeStudioTextFile(new Uint8Array([0xff]), "index.html")).toThrow("not valid UTF-8");
  });
  it("round trips arbitrary binary bytes without UTF-8 decoding", () => {
    const bytes = Uint8Array.from({ length: 70000 }, (_, i) => i % 256);
    const url = studioBytesToDataUrl(bytes, studioMimeType("assets/model.glb"));
    expect(url.startsWith("data:application/octet-stream;base64,")).toBe(true);
    expect(studioDataUrlToBytes(url)).toEqual(bytes);
    expect(isStudioTextFile("assets/model.glb")).toBe(false);
    expect(isStudioTextFile("src/App.vue")).toBe(true);
    expect(isStudioTextFile(".gitignore")).toBe(true);
  });
  it("classifies config dotfiles, env variants, and repo metadata as text", () => {
    for (const file of [
      ".env",
      ".env.example",
      ".env.local",
      ".env.production",
      ".gitignore",
      ".gitattributes",
      ".dockerignore",
      ".npmrc",
      ".nvmrc",
      ".editorconfig",
      ".prettierrc",
      ".eslintrc.json",
      "Containerfile",
      "Dockerfile",
      "Makefile",
      "CHANGELOG",
      "CONTRIBUTING",
      "scripts/setup.ps1",
      "data/report.tsv",
      "migrations/001_init.sql",
    ]) {
      expect(isStudioTextFile(file), file).toBe(true);
    }
    expect(isStudioTextFile("assets/logo.png")).toBe(false);
    expect(isStudioTextFile("assets/model.glb")).toBe(false);
  });
  it("rejects non-base64 data URLs instead of silently writing empty files", () => {
    expect(() => studioDataUrlToBytes("data:text/plain,hello")).toThrow();
  });
});
