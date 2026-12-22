import { describe, expect, it } from "vitest";
import { explorerFileSection, isHiddenExplorerPath } from "./codeStudioExplorerFiles";
import { studioFileIconName } from "./CodeStudioFileIcon";

describe("Explorer file types", () => {
  it("groups package manifests and directories separately from configuration", () => {
    for (const name of ["node_modules", ".pythonlibs", ".upm", "package.json", "package-lock.json", "pnpm-lock.yaml", "requirements.txt", "pyproject.toml"]) {
      expect(explorerFileSection(name)).toBe("packages");
    }
    for (const name of [".replit", "replit.nix", "tsconfig.app.json", "vite.config.ts", ".gitignore"]) {
      expect(explorerFileSection(name)).toBe("config");
    }
    expect(explorerFileSection("src")).toBe("project");
    expect(explorerFileSection("index.html")).toBe("project");
    expect(isHiddenExplorerPath("src/.cache/file.js")).toBe(true);
    expect(isHiddenExplorerPath("src/cache/file.js")).toBe(false);
  });

  it("selects language and named file icons", () => {
    expect(studioFileIconName("src/app.tsx")).toBe("reactts_official");
    expect(studioFileIconName("src/main.js")).toBe("js_official");
    expect(studioFileIconName("src/main.py")).toBe("python");
    expect(studioFileIconName("tsconfig.app.json")).toBe("tsconfig");
    expect(studioFileIconName(".replit")).toBe("replit");
    expect(studioFileIconName("package.json")).toBe("npm");
    expect(studioFileIconName(".github/workflows/build.yml")).toBe("githubactions");
    expect(studioFileIconName("unknown.custom")).toBeUndefined();
  });
});
