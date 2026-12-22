import { describe, expect, it, vi } from "vitest";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";
import { getGitHubPagesStatus, listGitHubRepositories, loadProjectPublicationHistory, publishProjectToGitHubPages, recordProjectPublication } from "./codeStudioPublish";

describe("GitHub Pages atomic static publishing", () => {
  it("stores source, build, commit, and provider status in local publication history", () => {
    const storage = new Map<string, string>();
    const previous = globalThis.localStorage;
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => void storage.set(key, value) } });
    try {
      recordProjectPublication({ projectId: "p1", projectName: "Site", owner: "alice", repo: "demo", branch: "gh-pages", commitSha: "commit1", deploymentId: "deploy1", sourceRevisionId: "source1", buildId: "build1", artifactHashes: [{ path: "index.html", sha256: "hash1", bytes: 24 }], submittedAt: 10, providerStatus: "built", providerCommit: "commit1", providerReportedUrl: "https://alice.github.io/demo/" });
      expect(loadProjectPublicationHistory("p1")).toMatchObject([{ commitSha: "commit1", sourceRevisionId: "source1", buildId: "build1", providerStatus: "built", providerCommit: "commit1" }]);
      expect(loadProjectPublicationHistory("other")).toEqual([]);
    } finally {
      if (previous) Object.defineProperty(globalThis, "localStorage", { configurable: true, value: previous });
      else delete (globalThis as { localStorage?: Storage }).localStorage;
    }
  });
  it("publishes nested HTML, binary assets and public static files in one tree", async () => {
    const project = makeProject("Site", "blank");
    project.files = [
      { id: "page", name: "pages/about.html", lang: "html", content: "<h1>About</h1>" },
      { id: "image", name: "assets/logo.png", lang: "js", content: "data:image/png;base64,AP+AAQ==" },
      { id: "robots", name: "public/robots.txt", lang: "js", content: "User-agent: *" },
      { id: "favicon", name: "public/favicon.svg", lang: "js", content: "<svg/>" },
      { id: "manifest", name: "public/manifest.webmanifest", lang: "js", content: '{"name":"Site"}' },
      { id: "sitemap", name: "public/sitemap.xml", lang: "js", content: "<urlset/>" },
    ];
    const requests: { url: string; body?: Record<string, unknown> }[] = [];
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      requests.push({ url, body: init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : undefined });
      if (url.endsWith("/site")) return Response.json({ default_branch: "main", permissions: { push: true } });
      if (url.includes("/git/ref/heads/")) return new Response("", { status: 404 });
      if (url.endsWith("/git/blobs")) return Response.json({ sha: `blob${requests.length}` });
      if (url.endsWith("/git/trees")) return Response.json({ sha: "tree" });
      if (url.endsWith("/git/commits")) return Response.json({ sha: "commit" });
      return Response.json({ ref: "refs/heads/gh-pages" });
    });
    try {
      await publishProjectToGitHubPages(project, { owner: "alice", repo: "site", token: "test" });
      const blobs = requests.filter(item => item.url.endsWith("/git/blobs"));
      expect(blobs[1]?.body?.content).toBe("AP+AAQ==");
      expect(blobs[2]?.body?.content).toBe(btoa("User-agent: *"));
      expect(blobs.slice(3, 6).map(item => item.body?.content)).toEqual([btoa("<svg/>"), btoa('{"name":"Site"}'), btoa("<urlset/>")]);
      const tree = requests.find(item => item.url.endsWith("/git/trees"))?.body?.tree as { path: string }[];
      expect(tree.map(item => item.path)).toEqual(["pages/about.html", "assets/logo.png", "robots.txt", "favicon.svg", "manifest.webmanifest", "sitemap.xml", ".runium-publish.json"]);
      const manifestBlob = blobs.find(item => {
        try { return (JSON.parse(atob(String(item.body?.content))) as { managedBy?: string }).managedBy === "runium"; }
        catch { return false; }
      });
      const manifest = JSON.parse(atob(String(manifestBlob?.body?.content))) as { pages: string[]; sourceRevisionId: string; buildId: string; artifacts: { path: string; sha256: string }[] };
      expect(manifest.pages).toEqual(["pages/about.html", "assets/logo.png", "robots.txt", "favicon.svg", "manifest.webmanifest", "sitemap.xml"]);
      expect(manifest.sourceRevisionId).toMatch(/^[a-f0-9]{64}$/);
      expect(manifest.buildId).toMatch(/^[a-f0-9]{64}$/);
      expect(manifest.artifacts).toHaveLength(6);
      expect(manifest.artifacts.every(artifact => /^[a-f0-9]{64}$/.test(artifact.sha256))).toBe(true);
    } finally { spy.mockRestore(); }
  });

  it("never uploads unrelated source configuration or notes", async () => {
    const project = makeProject("Site", "blank");
    project.files = [
      { id: "page", name: "index.html", lang: "html", content: "<h1>Site</h1>" },
      { id: "config", name: "config/private.json", lang: "js", content: '{"token":"not-for-publishing"}' },
      { id: "notes", name: "notes.txt", lang: "js", content: "private draft" },
      { id: "public", name: "public/robots.txt", lang: "js", content: "User-agent: *" },
    ];
    const requests: { url: string; body?: Record<string, unknown> }[] = [];
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      requests.push({ url, body: init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : undefined });
      if (url.endsWith("/site")) return Response.json({ default_branch: "main", permissions: { push: true } });
      if (url.includes("/git/ref/heads/")) return new Response("", { status: 404 });
      if (url.endsWith("/git/blobs")) return Response.json({ sha: `blob${requests.length}` });
      if (url.endsWith("/git/trees")) return Response.json({ sha: "tree" });
      if (url.endsWith("/git/commits")) return Response.json({ sha: "commit" });
      return Response.json({ ref: "refs/heads/gh-pages" });
    });
    try {
      await publishProjectToGitHubPages(project, { owner: "alice", repo: "site", token: "test" });
      const tree = requests.find(item => item.url.endsWith("/git/trees"))?.body?.tree as { path: string }[];
      expect(tree.map(item => item.path)).toEqual(["index.html", "robots.txt", ".runium-publish.json"]);
      expect(requests.filter(item => item.url.endsWith("/git/blobs"))).toHaveLength(3);
    } finally { spy.mockRestore(); }
  });

  it("rejects unsafe and colliding output before any Git writes", async () => {
    const project = makeProject("Site", "blank");
    project.files = [
      { id: "page", name: "index.html", lang: "html", content: "<h1>Site</h1>" },
      { id: "asset", name: "public/index.html", lang: "js", content: "data:text/html;base64,YQ==" },
    ];
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ default_branch: "main", permissions: { push: true } }));
    try {
      await expect(publishProjectToGitHubPages(project, { owner: "alice", repo: "site", token: "test" }))
        .rejects.toThrow(/conflicting build output/);
      expect(spy).toHaveBeenCalledTimes(1);
    } finally { spy.mockRestore(); }
  });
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
    expect(result.sourceRevisionId).toMatch(/^[a-f0-9]{64}$/);
    expect(result.buildId).toMatch(/^[a-f0-9]{64}$/);
    expect(result.deploymentId).toBeTruthy();
    expect(result.artifacts[0]?.sha256).toMatch(/^[a-f0-9]{64}$/);
    fetchSpy.mockRestore();
  });

  it("discovers authorized repositories via listGitHubRepositories", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      Response.json([
        {
          name: "demo-site",
          full_name: "alice/demo-site",
          default_branch: "main",
          private: true,
          owner: { login: "alice" },
          permissions: { push: true },
        },
        {
          name: "readonly",
          full_name: "org/readonly",
          default_branch: "main",
          private: false,
          owner: { login: "org" },
          permissions: { push: false },
        },
      ]),
    );
    const repos = await listGitHubRepositories("ghp_test");
    expect(repos).toEqual([
      { owner: "alice", name: "demo-site", fullName: "alice/demo-site", defaultBranch: "main", private: true, canPush: true },
      { owner: "org", name: "readonly", fullName: "org/readonly", defaultBranch: "main", private: false, canPush: false },
    ]);
    fetchSpy.mockRestore();
  });

  it("reports configured and unconfigured GitHub Pages status", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("", { status: 404 }))
      .mockResolvedValueOnce(
        Response.json({
          html_url: "https://alice.github.io/demo-site/",
          status: "built",
          source: { branch: "gh-pages", path: "/" },
        }),
      )
      .mockResolvedValueOnce(Response.json({ status: "built", commit: "abc123" }));
    expect(await getGitHubPagesStatus({ owner: "alice", repo: "demo-site", token: "ghp_test" })).toEqual({
      configured: false,
      url: null,
      status: null,
      branch: null,
      path: null,
      latestBuild: null,
    });
    expect(await getGitHubPagesStatus({ owner: "alice", repo: "demo-site", token: "ghp_test" })).toEqual({
      configured: true,
      url: "https://alice.github.io/demo-site/",
      status: "built",
      branch: "gh-pages",
      path: "/",
      latestBuild: { status: "built", commit: "abc123", errorMessage: null },
    });
    fetchSpy.mockRestore();
  });
});
