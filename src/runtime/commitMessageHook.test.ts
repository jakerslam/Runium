import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("local commit message validation", () => {
  it("uses the same policy as CI and ignores Git's comment lines", () => {
    const directory = mkdtempSync(join(tmpdir(), "runium-message-"));
    const file = join(directory, "message");
    const script = resolve("scripts/check-commit-message.mjs");
    const check = () => spawnSync(process.execPath, [script, file], { encoding: "utf8" });
    try {
      writeFileSync(file, "fix(editor): restore selection\n\n# Changes to be committed\n");
      expect(check().status).toBe(0);
      writeFileSync(file, "Restore selection\n");
      const invalid = check();
      expect(invalid.status).toBe(1);
      expect(invalid.stderr).toContain("Conventional Commit");
      writeFileSync(file, "# empty message\n");
      expect(check().status).toBe(1);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("does not allow invalid messages through an installed hook", () => {
    const directory = mkdtempSync(join(tmpdir(), "runium-hook-"));
    const git = (...args: string[]) => execFileSync("git", args, { cwd: directory, encoding: "utf8" });
    try {
      git("init");
      git("config", "user.email", "dev@example.com");
      git("config", "user.name", "Dev");
      // The hook resolves scripts relative to the worktree, as in a real checkout.
      mkdirSync(join(directory, "scripts"));
      for (const name of ["check-commit-message.mjs", "conventional-commit.mjs"]) {
        copyFileSync(resolve("scripts", name), join(directory, "scripts", name));
      }
      git("config", "core.hooksPath", resolve("scripts/git-hooks"));
      expect(() => git("commit", "--allow-empty", "-m", "Restore selection")).toThrow();
      expect(git("commit", "--allow-empty", "-m", "fix: restore selection")).toContain("restore selection");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
