import { describe, expect, it } from "vitest";
import {
  bumpVersion,
  expandCommitsForRelease,
  planRelease,
  renderChangelogSection,
  upsertChangelog,
} from "../../scripts/semantic-release.mjs";

const commit = (message: string, sha = "abcdef123456") => ({ sha, parentCount: 1, message });

describe("semantic release planning", () => {
  it("records a baseline instead of releasing historical commits", () => {
    const plan = planRelease({
      currentVersion: "0.1.0",
      latestTagVersion: null,
      commits: [commit("feat: add the workspace")],
    });
    expect(plan).toMatchObject({ action: "baseline", nextVersion: "0.1.0" });
  });

  it("bumps from aggregated conventional commits and ignores maintenance", () => {
    expect(planRelease({
      currentVersion: "0.1.0",
      latestTagVersion: "0.1.0",
      commits: [commit("docs: describe release tags"), commit("test: cover preview reloads"), commit("refactor: extract preview polling")],
    }).action).toBe("none");

    expect(planRelease({
      currentVersion: "0.1.0",
      latestTagVersion: "0.1.0",
      commits: [commit("fix: restore preview checks"), commit("feat: add split groups")],
    })).toMatchObject({ action: "release", nextVersion: "0.2.0", level: "minor" });

    expect(planRelease({
      currentVersion: "0.2.0",
      latestTagVersion: "0.2.0",
      commits: [commit("perf: reuse the compiled worker")],
    })).toMatchObject({ nextVersion: "0.2.1", level: "patch" });

    expect(planRelease({
      currentVersion: "0.2.1",
      latestTagVersion: "0.2.1",
      commits: [commit("feat(storage)!: replace the persistence format")],
    })).toMatchObject({ nextVersion: "1.0.0", level: "major" });
  });

  it("honors an explicit release request and resumes an unpublished bump", () => {
    expect(planRelease({
      currentVersion: "0.1.0",
      latestTagVersion: "0.1.0",
      commits: [commit("docs: describe release tags")],
      forceLevel: "patch",
    })).toMatchObject({ action: "release", nextVersion: "0.1.1" });

    expect(planRelease({
      currentVersion: "0.2.0",
      latestTagVersion: "0.1.0",
      commits: [commit("chore(release): 0.2.0")],
    })).toMatchObject({ action: "resume", nextVersion: "0.2.0" });
  });

  it("counts conventional commits inside merge commit bodies", () => {
    const merge = {
      sha: "merge123",
      parentCount: 2,
      message: "Merge pull request #137 from jakerslam/fix/remove-activity-left-border\n\nfix(workbench): remove left border indicator on selected activity bar items",
    };
    expect(planRelease({
      currentVersion: "0.1.1",
      latestTagVersion: "0.1.1",
      commits: expandCommitsForRelease([merge]),
    })).toMatchObject({ action: "release", nextVersion: "0.1.2", level: "patch" });
  });

  it("writes a changelog section once", () => {
    const section = renderChangelogSection("0.2.0", [
      { sha: "abc1234ffff", parentCount: 1, message: "feat(editor): add split groups", parsed: { ok: true, type: "feat", scope: "editor", description: "add split groups", breaking: false } },
      { sha: "def5678ffff", parentCount: 1, message: "fix: restore preview checks", parsed: { ok: true, type: "fix", scope: "", description: "restore preview checks", breaking: false } },
    ], "2026-12-25");
    expect(section).toContain("## 0.2.0 (2026-12-25)");
    expect(section).toContain("**editor:** add split groups");
    const changelog = upsertChangelog("# Changelog\n", section);
    expect(upsertChangelog(changelog, section)).toBe(changelog);
    expect(bumpVersion("0.9.0", "minor")).toBe("0.10.0");
  });
});
