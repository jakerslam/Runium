import { afterEach, expect, it, vi } from "vitest";
import { githubClient, githubRepository, githubOriginLink } from "./codeStudioGitHub";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";

afterEach(() => vi.unstubAllGlobals());
it("only links recognized GitHub origins without credentials", () => {
  expect(githubOriginLink("https://github.com/example/demo.git")).toEqual({ name: "example/demo", url: "https://github.com/example/demo" });
  for (const url of ["", "https://user:secret@github.com/example/demo", "https://github.com.evil.test/example/demo", "https://github.com/example/demo?token=secret", "git@github.com:example/demo.git"]) {
    expect(githubOriginLink(url)).toBeNull();
  }
});
it("accepts GitHub repositories only without embedded credentials", () => {
  expect(githubRepository("https://github.com/example/demo.git")).toBe("example/demo");
  expect(() => githubRepository("https://user:secret@github.com/example/demo")).toThrow();
  expect(() => githubRepository("https://evil.example/example/demo")).toThrow();
});
it("rejects stale pushes before uploading and never sends tokens elsewhere", async () => {
  const fetchMock = vi.fn(async () => Response.json({ object: { sha: "new" } }));
  vi.stubGlobal("fetch", fetchMock);
  await expect(githubClient("secret").push({ repository: "example/demo", branch: "main", sha: "old", tree: "tree", paths: [] },
    makeProject("demo", "blank"), "update")).rejects.toThrow("Upstream changed");
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/^https:\/\/api\.github\.com\//), expect.objectContaining({ redirect: "error", credentials: "omit" }));
});
it("surfaces revoked credentials", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 401 })));
  await expect(githubClient("expired").branches("example/demo")).rejects.toThrow("expired or were revoked");
});

it("imports a bounded source scope with ancestor context and blocks direct publication", async () => {
  const tree = [
    "AGENTS.md", "package.json", "apps/tool/package.json", "apps/tool/src/main.ts", "apps/other/src/main.ts",
  ].map(path => ({ path, type: "blob", sha: path, size: 4, mode: "100644" }));
  const fetchMock = vi.fn(async (url: string) => {
    if (url.includes("/commits/")) return Response.json({ sha: "commit", commit: { tree: { sha: "tree" } } });
    if (url.includes("/git/trees/")) return Response.json({ truncated: false, tree });
    if (url.includes("/git/blobs/")) return Response.json({ encoding: "base64", content: btoa("text") });
    throw new Error("Unexpected request");
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = githubClient();
  const { project, snapshot } = await client.download("example/large", "main", makeProject("demo", "blank"), ["apps/tool/src"]);
  expect(project.files.map(file => file.name)).toEqual(["AGENTS.md", "package.json", "apps/tool/package.json", "apps/tool/src/main.ts"]);
  expect(project.sourceScope).toEqual({ repository: "example/large", branch: "main", sha: "commit", prefixes: ["apps/tool/src"] });
  expect(fetchMock).toHaveBeenCalledTimes(6);
  await expect(client.push(snapshot, project, "update")).rejects.toThrow("Scoped snapshots");
  await expect(client.download("example/large", "main", project, ["../outside"])).rejects.toThrow("valid repository paths");
});

it("reviews only scoped changes and creates a new branch without changing the base", async () => {
  const { createHash } = await import("node:crypto");
  const hash = (text: string) => createHash("sha1").update("blob " + Buffer.byteLength(text) + "\0" + text).digest("hex");
  const sha = "a".repeat(40), tree = "b".repeat(40);
  const project = { ...makeProject("demo", "blank"), sourceScope: { repository: "example/demo", branch: "main", sha, prefixes: ["src"] },
    files: [
      { id: "1", name: "src/app.ts", content: "new", lang: "js" as const },
      { id: "2", name: "package.json", content: "context only", lang: "js" as const },
    ] };
  const calls: { url: string; method: string; body?: string }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    const method = init.method ?? "GET";
    calls.push({ url, method, body: init.body as string | undefined });
    if (url.includes("/commits/")) return Response.json({ sha, commit: { tree: { sha: tree } } });
    if (url.includes("/git/trees/")) return Response.json({ truncated: false, tree: [
      { path: "src/app.ts", type: "blob", mode: "100755", sha: hash("old") },
      { path: "src/removed.ts", type: "blob", mode: "100644", sha: hash("remove") },
      { path: "package.json", type: "blob", mode: "100644", sha: hash("context") },
    ] });
    if (url.includes("/git/ref/heads/")) return Response.json({ object: { sha } });
    if (url.endsWith("/git/refs")) return Response.json({});
    if (method === "POST") return Response.json({ sha: "c".repeat(40) });
    throw new Error("Unexpected request");
  }));
  const client = githubClient("token");
  const plan = await client.planScopedPublication(project);
  expect(plan.changes.map(({ path, kind, mode }) => ({ path, kind, mode }))).toEqual([
    { path: "src/app.ts", kind: "modify", mode: "100755" },
    { path: "src/removed.ts", kind: "delete", mode: "100644" },
  ]);
  await expect(client.publishScopedBranch(project, plan, "main", "change")).rejects.toThrow("new branch");
  await expect(client.publishScopedBranch(project, plan, "fix/change", "change")).resolves.toEqual({ branch: "fix/change", sha: "c".repeat(40) });
  const ref = calls.find(c => c.url.endsWith("/git/refs"));
  expect(JSON.parse(ref!.body!)).toEqual({ ref: "refs/heads/fix/change", sha: "c".repeat(40) });
  expect(calls.some(c => c.method === "PATCH")).toBe(false);
});

it("rejects a changed base and changed reviewed content before writing", async () => {
  const sha = "a".repeat(40);
  const project = { ...makeProject("demo", "blank"), sourceScope: { repository: "example/demo", branch: "main", sha, prefixes: ["src"] },
    files: [{ id: "1", name: "src/new.ts", content: "first", lang: "js" as const }] };
  const fetchMock = vi.fn(async (url: string, _init: RequestInit) => {
    if (url.includes("/commits/")) return Response.json({ sha, commit: { tree: { sha: "tree" } } });
    if (url.includes("/git/trees/")) return Response.json({ truncated: false, tree: [] });
    return Response.json({ object: { sha: "changed" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = githubClient("token"), plan = await client.planScopedPublication(project);
  await expect(client.publishScopedBranch({ ...project, files: [{ ...project.files[0]!, content: "second" }] }, plan, "fix/change", "change")).rejects.toThrow("Source changed");
  await expect(client.publishScopedBranch(project, plan, "fix/change", "change")).rejects.toThrow("Upstream changed");
  expect(fetchMock.mock.calls.every(([, init]) => !init || (init as RequestInit).method === "GET")).toBe(true);
});
