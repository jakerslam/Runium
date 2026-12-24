import { afterEach, expect, it, vi } from "vitest";
import { releaseCompanionSession } from "./companionSessionRelease";

afterEach(() => vi.unstubAllGlobals());

it("releases a workspace on page exit without putting credentials in the URL", async () => {
  const fetch = vi.fn().mockRejectedValue(new Error("offline"));
  vi.stubGlobal("fetch", fetch);
  releaseCompanionSession("http://127.0.0.1:43127", "secret");
  expect(fetch).toHaveBeenCalledWith("http://127.0.0.1:43127/disconnect", expect.objectContaining({
    keepalive: true, credentials: "omit", redirect: "error",
    headers: expect.objectContaining({ Authorization: "Bearer secret" })
  }));
  await Promise.resolve();
});
