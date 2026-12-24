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
