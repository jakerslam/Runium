import { expect, it, vi } from "vitest";
import { boundedGitHttp, githubGitHttp, publicGitUrl } from "./codeStudioGitTransport";

it("rejects credentials, private hosts and non-HTTPS repositories", () => {
  for (const url of ["http://example.org/a.git", "https://user:secret@example.org/a.git", "https://127.0.0.1/a.git", "https://example.org/a.git?token=x"]) {
    expect(() => publicGitUrl(url)).toThrow();
  }
  expect(publicGitUrl("https://example.org/org/repo.git")).toBe("https://example.org/org/repo.git");
});

it("limits transport to the selected repository and omits credentials", async () => {
  const fetchMock = vi.fn(async () => new Response("git data"));
  vi.stubGlobal("fetch", fetchMock);
  try {
    const http = boundedGitHttp("https://example.org/org/repo.git");
    await expect(http.request({ url: "https://other.org/org/repo.git/info/refs" })).rejects.toThrow(/outside/);
    const response = await http.request({ url: "https://example.org/org/repo.git/info/refs" });
    const chunks = []; for await (const chunk of response.body!) chunks.push(chunk);
    expect(new TextDecoder().decode(chunks[0])).toBe("git data");
    expect(fetchMock).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ credentials: "omit", redirect: "error" }));
  } finally { vi.unstubAllGlobals(); }
});

it("routes only selected GitHub smart HTTP operations through the fixed endpoint", async () => {
  const fetchMock = vi.fn(async () => new Response("pack"));
  vi.stubGlobal("fetch", fetchMock);
  try {
    const http = githubGitHttp("https://github.com/example/demo.git");
    await expect(http.request({ url: "https://github.com/other/demo.git/info/refs" })).rejects.toThrow("outside");
    await expect(http.request({ url: "https://github.com/example/demo.git/config" })).rejects.toThrow("Unsupported");
    const response = await http.request({ url: "https://github.com/example/demo.git/info/refs?service=git-upload-pack", method: "GET" });
    const chunks = []; for await (const chunk of response.body!) chunks.push(chunk);
    expect(new TextDecoder().decode(chunks[0])).toBe("pack");
    expect(fetchMock).toHaveBeenCalledWith("/api/git?repo=example%2Fdemo&op=info%2Frefs&service=git-upload-pack", expect.objectContaining({ redirect: "error" }));
  } finally { vi.unstubAllGlobals(); }
});

it("explains the gateway limit when cloning a large repository", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("Too large", { status: 413 })));
  try {
    const http = githubGitHttp("https://github.com/example/demo.git");
    await expect(http.request({ url: "https://github.com/example/demo.git/git-upload-pack", method: "POST" }))
      .rejects.toThrow("Import a source ZIP");
  } finally { vi.unstubAllGlobals(); }
});
