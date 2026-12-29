import { describe, expect, it } from "vitest";
import { buildGitHubHandoff, consumeGitHubHandoff, githubRepositoryKey, hasGitHubHandoff, queueGitHubHandoff } from "./githubHandoff";

describe("GitHub handoff", () => {
  it("accepts only repository coordinates and pinned heads", () => {
    expect(githubRepositoryKey("https://github.com/Owner/Repo.git")).toBe("owner/repo");
    expect(githubRepositoryKey("https://evil.example/owner/repo")).toBeNull();
    expect(buildGitHubHandoff("owner/repo", { pullRequestNumber: 1, headSha: "bad", title: "x" })).toBeNull();
  });
  it("queues a draft only for the chosen project and consumes it once", () => {
    const draft = buildGitHubHandoff("owner/repo", { pullRequestNumber: 2, headSha: "a".repeat(40), title: "Fix\nissue" })!;
    expect(draft).toContain("https://github.com/owner/repo/pull/2");
    queueGitHubHandoff("p", draft);
    expect(hasGitHubHandoff("other")).toBe(false);
    expect(consumeGitHubHandoff("other")).toBeNull();
    expect(consumeGitHubHandoff("p")).toBe(draft);
    expect(consumeGitHubHandoff("p")).toBeNull();
  });
});
