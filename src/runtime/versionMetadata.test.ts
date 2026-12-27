import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, it } from "vitest";

it("labels local, deployed, and release builds without inventing a Vercel build number", () => {
  const cwd = mkdtempSync(join(tmpdir(), "runium-version-"));
  const script = resolve("scripts/version.mjs");
  try {
    mkdirSync(join(cwd, "src"));
    writeFileSync(join(cwd, "package.json"), '{"version":"0.1.0"}');
    const generate = (extra: Record<string, string>) => {
      const env = { ...process.env, VERCEL: "", VERCEL_GIT_COMMIT_SHA: "", GITHUB_SHA: "", RUNIUM_BUILD_NUMBER: "", ...extra };
      execFileSync(process.execPath, [script], { cwd, env });
      return JSON.parse(readFileSync(join(cwd, "src/version.generated.json"), "utf8")) as { version: string; commit: string; build: string | null };
    };
    expect(generate({})).toMatchObject({ environment: "development", dirty: false, builtAt: expect.any(String) });
    expect(generate({}).version).toBe("0.1.0-dev");
    expect(generate({ VERCEL: "1", VERCEL_GIT_COMMIT_SHA: "abc1234567" })).toMatchObject({ version: "0.1.0", commit: "abc1234567", build: null });
    expect(generate({ GITHUB_SHA: "def9876543", RUNIUM_BUILD_NUMBER: "67" })).toMatchObject({ version: "0.1.0-build.67", commit: "def9876543", build: "67" });
    expect(generate({ GITHUB_SHA: "def9876543", RUNIUM_BUILD_NUMBER: "67", RUNIUM_RELEASE: "1" })).toMatchObject({ version: "0.1.0", commit: "def9876543", build: "67" });
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
