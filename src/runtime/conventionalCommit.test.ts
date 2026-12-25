import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  isExcludedCommit,
  parseConventionalCommit,
  releaseLevelForCommit,
  validateConventionalCommit,
} from "../../scripts/conventional-commit.mjs";

describe("conventional commits", () => {
  it("accepts supported types, optional scopes, and breaking-change notation", () => {
    expect(parseConventionalCommit("feat(editor): add split groups")).toMatchObject({ ok: true, type: "feat", scope: "editor", breaking: false });
    expect(parseConventionalCommit("fix!: drop the legacy preview protocol")).toMatchObject({ ok: true, type: "fix", breaking: true });
    expect(parseConventionalCommit("perf(preview): reuse the compiled worker")).toMatchObject({ ok: true, type: "perf" });
    expect(parseConventionalCommit("revert: restore the previous explorer selection\n\nThis reverts commit abc1234.")).toMatchObject({ ok: true, type: "revert" });
    expect(parseConventionalCommit("feat: replace workspace storage\n\nBREAKING CHANGE: saved projects must be exported again.")).toMatchObject({ breaking: true });
  });

  it("explains how to fix an invalid message", () => {
    const result = validateConventionalCommit("Keep starter preview checks running", { kind: "pr-title" });
    expect(result.ok).toBe(false);
    expect(result.error).toContain("Pull request title is not a Conventional Commit.");
    expect(result.error).toContain("Keep starter preview checks running");
    expect(result.error).toContain("feat, fix, perf, refactor, test, docs, style, ci, build, chore, revert");
    expect(result.error).toContain("fix: restore preview title checks after iframe reload");
  });

  it("rejects unsupported types and empty descriptions", () => {
    expect(parseConventionalCommit("feature: add tabs").problems.join(" ")).toContain("Unsupported type");
    expect(parseConventionalCommit("fix: ").ok).toBe(false);
    expect(parseConventionalCommit("Fix: restore preview").problems.join(" ")).toContain("lowercase");
  });

  it("excludes merge commits and automated release commits", () => {
    expect(isExcludedCommit({ message: "Merge pull request #107 from jakerslam/cursor/preview-title-poll-eb4f", parentCount: 2 })).toBe(true);
    expect(isExcludedCommit({ message: "chore(release): 0.2.0", parentCount: 1 })).toBe(true);
    expect(isExcludedCommit({ message: "fix: restore preview checks", parentCount: 1 })).toBe(false);
  });

  it("maps conventional types onto release levels", () => {
    expect(releaseLevelForCommit(parseConventionalCommit("feat: add tabs"))).toBe("minor");
    expect(releaseLevelForCommit(parseConventionalCommit("fix: restore preview"))).toBe("patch");
    expect(releaseLevelForCommit(parseConventionalCommit("perf: reuse the worker"))).toBe("patch");
    expect(releaseLevelForCommit(parseConventionalCommit("docs: describe release tags"))).toBeNull();
    expect(releaseLevelForCommit(parseConventionalCommit("chore: record the baseline\n\nRelease-As: patch"))).toBe("patch");
    expect(releaseLevelForCommit(parseConventionalCommit("refactor!: rename the project store"))).toBe("major");
  });

  it("checks a pull request title and only the commits unique to that change", () => {
    const cwd = mkdtempSync(join(tmpdir(), "runium-commits-"));
    const script = resolve("scripts/check-conventional-commits.mjs");
    const git = (...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8" });
    try {
      git("init");
      git("config", "user.email", "dev@example.com");
      git("config", "user.name", "Dev");
      writeFileSync(join(cwd, "README.md"), "base\n");
      git("add", "README.md");
      git("commit", "-m", "legacy message without a prefix");
      const base = git("rev-parse", "HEAD").trim();
      writeFileSync(join(cwd, "README.md"), "next\n");
      git("add", "README.md");
      git("commit", "-m", "fix: restore preview checks");
      const head = git("rev-parse", "HEAD").trim();
      const output = execFileSync(process.execPath, [script], {
        cwd,
        encoding: "utf8",
        env: { ...process.env, EVENT_NAME: "pull_request", PR_TITLE: "fix: restore preview checks", BASE_SHA: base, HEAD_SHA: head },
      });
      expect(output).toContain("Conventional Commit checks passed");
      expect(() => execFileSync(process.execPath, [script], {
        cwd,
        encoding: "utf8",
        env: { ...process.env, EVENT_NAME: "pull_request", PR_TITLE: "Restore preview checks", BASE_SHA: base, HEAD_SHA: head },
      })).toThrow(/Pull request title is not a Conventional Commit/);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });
});
