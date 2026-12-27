import { describe, expect, it, vi } from "vitest";
import { Readable } from "node:stream";
import type { IncomingMessage, ServerResponse } from "node:http";
import handler, { MAX_GIT_TRANSFER_BYTES } from "../../api/git";

function mockRes() {
  const headers: Record<string, string> = {};
  const chunks: Buffer[] = [];
  const res = {
    statusCode: 200,
    headersSent: false,
    setHeader(k: string, v: string) { headers[k.toLowerCase()] = v; },
    write(chunk: Uint8Array) { chunks.push(Buffer.from(chunk)); return true; },
    end(chunk?: string | Uint8Array) {
      if (chunk) chunks.push(Buffer.from(chunk));
      (res as { headersSent: boolean }).headersSent = true;
    },
    destroy() {},
  } as unknown as ServerResponse & { headers: Record<string, string>; bodyText: () => string };
  return {
    res,
    headers,
    bodyText: () => Buffer.concat(chunks).toString("utf8"),
  };
}

function mockReq(url: string, method = "GET", headers: Record<string, string> = {}, body = Buffer.alloc(0)) {
  const stream = Readable.from(body.length ? [body] : []);
  return Object.assign(stream, {
    url,
    method,
    headers,
    socket: { remoteAddress: "127.0.0.1" },
  }) as unknown as IncomingMessage;
}

describe("Git HTTP gateway (/api/git)", () => {
  it("rejects arbitrary destinations, invalid ops, and wrong HTTP methods", async () => {
    const r1 = mockRes();
    await handler(mockReq("/api/git?repo=https://evil.com/x&op=info/refs&service=git-upload-pack"), r1.res);
    expect(r1.res.statusCode).toBe(400);

    const r2 = mockRes();
    await handler(mockReq("/api/git?repo=owner/repo&op=objects/pack"), r2.res);
    expect(r2.res.statusCode).toBe(400);

    const r3 = mockRes();
    await handler(mockReq("/api/git?repo=owner/repo&op=git-upload-pack", "GET"), r3.res);
    expect(r3.res.statusCode).toBe(400);
  });

  it("rejects cross-origin requests and sets no-store cache headers", async () => {
    const r = mockRes();
    await handler(
      mockReq("/api/git?repo=owner/repo&op=info/refs&service=git-upload-pack", "GET", {
        origin: "https://evil.example",
        host: "runium.app",
      }),
      r.res,
    );
    expect(r.res.statusCode).toBe(403);
    expect(r.headers["cache-control"]).toBe("no-store");
    expect(r.headers["cross-origin-resource-policy"]).toBe("same-origin");
  });

  it("enforces the 4 MiB request payload limit", async () => {
    const r = mockRes();
    const oversized = Buffer.alloc(MAX_GIT_TRANSFER_BYTES + 1024);
    await handler(mockReq("/api/git?repo=owner/repo&op=git-upload-pack", "POST", {}, oversized), r.res);
    expect(r.res.statusCode).toBe(413);
  });

  it("returns a clear error before sending an oversized upstream pack", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(Buffer.alloc(MAX_GIT_TRANSFER_BYTES + 1), { status: 200 }),
    );
    try {
      const r = mockRes();
      await handler(mockReq("/api/git?repo=owner/repo&op=git-upload-pack", "POST"), r.res);
      expect(r.res.statusCode).toBe(413);
      expect(r.bodyText()).toContain("4 MiB gateway transfer limit");
    } finally { fetchSpy.mockRestore(); }
  });

  it("proxies valid GitHub smart HTTP requests without following redirects", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("001e# service=git-upload-pack\n0000", {
        status: 200,
        headers: { "content-type": "application/x-git-upload-pack-advertisement" },
      }),
    );
    const r = mockRes();
    await handler(
      mockReq("/api/git?repo=jakerslam/Runium&op=info/refs&service=git-upload-pack", "GET", {
        authorization: "Basic secret",
      }),
      r.res,
    );
    expect(r.res.statusCode).toBe(200);
    expect(r.bodyText()).toContain("git-upload-pack");
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://github.com/jakerslam/Runium.git/info/refs?service=git-upload-pack",
      expect.objectContaining({ redirect: "error", method: "GET" }),
    );
    fetchSpy.mockRestore();
  });
});
