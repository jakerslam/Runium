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
