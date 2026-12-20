import { describe, expect, it, vi } from "vitest";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";
import { publishProjectToGitHubPages } from "./codeStudioPublish";

describe("GitHub Pages static publishing", () => {
  it("validates repository and token inputs", async () => {
    const project = makeProject("Site", "blank");
    await expect(
      publishProjectToGitHubPages(project, { owner: "../bad", repo: "site", token: "tok" }),
    ).rejects.toThrow(/Invalid GitHub repository/);
    await expect(
      publishProjectToGitHubPages(project, { owner: "alice", repo: "site", token: "" }),
    ).rejects.toThrow(/token is required/);
  });

  it("publishes compiled HTML artifacts to gh-pages and returns the Pages URL", async () => {
    const project = makeProject("Site", "blank");
    project.files = [
      { id: "h", name: "index.html", lang: "html", content: "<h1>Published</h1>" },
    ];
    const fetchSpy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("", { status: 404 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ commit: { sha: "abc123def" } }), { status: 201 }),
      );

    const result = await publishProjectToGitHubPages(project, {
      owner: "alice",
      repo: "demo-site",
      token: "ghp_test",
    });

    expect(result.url).toBe("https://alice.github.io/demo-site/");
    expect(result.commitSha).toBe("abc123def");
    expect(result.branch).toBe("gh-pages");
    expect(result.pagesCount).toBe(1);
    fetchSpy.mockRestore();
  });
});
