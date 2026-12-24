import { expect, it, vi, afterEach } from "vitest";
import { assertPublishableGitFile } from "./codeStudioGitPublication";
import { githubClient } from "./codeStudioGitHub";

const bytes = (text: string) => new TextEncoder().encode(text);
afterEach(() => vi.unstubAllGlobals());
it("blocks protected paths and credentials across Git history", () => {
  for (const name of [".env", "config/.env.production", "keys/id_rsa", "credentials.json", "key.pem"])
    expect(() => assertPublishableGitFile(name, bytes("example"))).toThrow("Protected");
  expect(() => assertPublishableGitFile("src/config.ts", bytes("const token = 'ghp_" + "a".repeat(24) + "'"))).toThrow("credential");
  expect(() => assertPublishableGitFile("assets/logo.png", new Uint8Array([137, 80, 78, 71]))).not.toThrow();
  expect(() => assertPublishableGitFile("src/app.ts", bytes("export const value = 1;"))).not.toThrow();
});
it("requires confirmed write access and an empty repository", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json({ private: true, permissions: { push: true } }))
    .mockResolvedValueOnce(Response.json([{ name: "main" }]))
    .mockResolvedValueOnce(Response.json([]));
  vi.stubGlobal("fetch", fetchMock);
  await expect(githubClient("test-token").verifyEmptyWritable("owner/repo")).rejects.toThrow("empty");
  expect(fetchMock).toHaveBeenCalledTimes(3);
  await expect(githubClient("").verifyEmptyWritable("owner/repo")).rejects.toThrow("token");
});
