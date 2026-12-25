import { describe, expect, it } from "vitest";
import { isExcludedByDefaultDir, isSensitiveConfigPath, scanImportEntries } from "./codeStudioImportPolicy";

describe("codeStudioImportPolicy", () => {
  it("excludes disposable dependency and cache directories without dropping source, lockfiles, or model weights", () => {
    const summary = scanImportEntries([
      { path: "src/main.py", size: 1200 },
      { path: "package-lock.json", size: 50000 },
      { path: ".env.example", size: 120 },
      { path: ".gitignore", size: 80 },
      { path: "weights/model.bin", size: 800000 },
      { path: "node_modules/react/index.js", size: 4000000 },
      { path: ".venv/lib/site-packages/torch.py", size: 12000000 },
      { path: "__pycache__/main.cpython-313.pyc", size: 3000 },
      { path: ".env.local", size: 200 },
    ]);
    expect(summary.discoveredCount).toBe(9);
    expect(summary.selected.map(e => e.path)).toEqual([
      "src/main.py",
      "package-lock.json",
      ".env.example",
      ".gitignore",
      "weights/model.bin",
      ".env.local",
    ]);
    expect(summary.excluded.map(e => e.path)).toEqual([
      "node_modules/react/index.js",
      ".venv/lib/site-packages/torch.py",
      "__pycache__/main.cpython-313.pyc",
    ]);
    expect(summary.sensitive.map(e => e.path)).toEqual([".env.local"]);
  });

  it("flags sensitive env/key files but not .env.example", () => {
    expect(isSensitiveConfigPath(".env")).toBe(true);
    expect(isSensitiveConfigPath(".env.production")).toBe(true);
    expect(isSensitiveConfigPath("keys/server.pem")).toBe(true);
    expect(isSensitiveConfigPath(".env.example")).toBe(false);
    expect(isExcludedByDefaultDir("scripts/build")).toBe(false);
  });
});
