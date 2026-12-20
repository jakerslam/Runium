import { describe, expect, it, vi } from "vitest";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";
import { publishProjectToGitHubPages } from "./codeStudioPublish";

describe("GitHub Pages atomic static publishing", () => {
  it("does not let a same-named but different project claim a managed branch", async () => {
    const project = makeProject("Same Name", "blank");
    project.files = [{ id: "html", name: "index.html", lang: "html", content: "<h1>Same Name</h1>" }];
    const encoded = btoa(JSON.stringify({ managedBy: "runium", projectName: "Same Name", projectId: "other-project", pages: ["index.html"] }));
    const spy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ default_branch: "main", permissions: { push: true } }))
      .mockResolvedValueOnce(Response.json({ object: { sha: "parent" } }))
      .mockResolvedValueOnce(Response.json({ tree: { sha: "tree" } }))
      .mockResolvedValueOnce(Response.json({ encoding: "base64", content: encoded }));
    try {
      await expect(publishProjectToGitHubPages(project, { owner: "alice", repo: "site", token: "test" }))
        .rejects.toThrow(/different Runium project/);
      expect(spy).toHaveBeenCalledTimes(4);
    } finally { spy.mockRestore(); }
  });
  it("requires explicit authorization to adopt a legacy name-only deployment", async () => {
    const project = makeProject("Old Site", "blank");
    project.files = [{ id: "html", name: "index.html", lang: "html", content: "<h1>Old Site</h1>" }];
    const encoded = btoa(JSON.stringify({ managedBy: "runium", projectName: "Old Site", pages: ["index.html"] }));
    const spy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ default_branch: "main", permissions: { push: true } }))
      .mockResolvedValueOnce(Response.json({ object: { sha: "parent" } }))
      .mockResolvedValueOnce(Response.json({ tree: { sha: "tree" } }))
      .mockResolvedValueOnce(Response.json({ encoding: "base64", content: encoded }));
    try {
      await expect(publishProjectToGitHubPages(project, { owner: "alice", repo: "site", token: "test" }))
        .rejects.toThrow(/Explicitly authorize adoption/);
      expect(spy).toHaveBeenCalledTimes(4);
    } finally { spy.mockRestore(); }
  });
  it("rejects the actual default branch even when named differently", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ default_branch: "trunk", permissions: { push: true } }));
    try {
      await expect(publishProjectToGitHubPages(makeProject("Site", "blank"), {
        owner: "alice", repo: "site", branch: "trunk", token: "test",
      })).rejects.toThrow("default branch");
      expect(spy).toHaveBeenCalledTimes(1);
    } finally { spy.mockRestore(); }
  });
  it("validates repository and token inputs", async () => {
    const project = makeProject("Site", "blank");
    await expect(
      publishProjectToGitHubPages(project, { owner: "../bad", repo: "site", token: "tok" }),
    ).rejects.toThrow(/Invalid GitHub repository/);
    await expect(
      publishProjectToGitHubPages(project, { owner: "alice", repo: "site", token: "" }),
    ).rejects.toThrow(/token is required/);
    await expect(
      publishProjectToGitHubPages(project, { owner: "alice", repo: "site", branch: "main", token: "tok" }),
    ).rejects.toThrow(/Refusing to publish directly to source branch/);
  });

  it("atomically publishes compiled HTML artifacts via Git Data API and returns the Pages URL", async () => {
    const project = makeProject("Site", "blank");
    project.files = [
      { id: "h", name: "index.html", lang: "html", content: "<h1>Published</h1>" },
    ];
    const fetchSpy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ default_branch: "main", permissions: { push: true } }))
      .mockResolvedValueOnce(new Response("", { status: 404 })) // ref check
      .mockResolvedValueOnce(new Response(JSON.stringify({ sha: "blob1" }), { status: 201 })) // page blob
      .mockResolvedValueOnce(new Response(JSON.stringify({ sha: "blob2" }), { status: 201 })) // manifest blob
      .mockResolvedValueOnce(new Response(JSON.stringify({ sha: "tree1" }), { status: 201 })) // tree
      .mockResolvedValueOnce(new Response(JSON.stringify({ sha: "commit123" }), { status: 201 })) // commit
      .mockResolvedValueOnce(new Response(JSON.stringify({ ref: "refs/heads/gh-pages" }), { status: 201 })); // create ref

    const result = await publishProjectToGitHubPages(project, {
      owner: "alice",
      repo: "demo-site",
      token: "ghp_test",
    });

    expect(result.url).toBe("https://alice.github.io/demo-site/");
    expect(result.commitSha).toBe("commit123");
    expect(result.branch).toBe("gh-pages");
    expect(result.pagesCount).toBe(1);
    fetchSpy.mockRestore();
  });
});
