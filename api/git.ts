import type { IncomingMessage, ServerResponse } from "node:http";

export const config = { api: { bodyParser: false } };
/** GitHub smart HTTP only; never follow redirects or accept arbitrary destinations. */
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? "/", "https://runium.invalid");
  const repo = url.searchParams.get("repo") ?? "";
  const service = url.searchParams.get("service");
  const operation = url.searchParams.get("op");
  if (!/^[a-z0-9_-]+\/[a-z0-9_.-]+$/i.test(repo) || repo.includes("..") ||
    !["info/refs", "git-upload-pack", "git-receive-pack"].includes(operation ?? "") ||
    (operation === "info/refs" ? req.method !== "GET" || !["git-upload-pack", "git-receive-pack"].includes(service ?? "") : req.method !== "POST")) {
    res.statusCode = 400; res.end("Invalid Git request"); return;
  }
  try {
    const chunks: Buffer[] = []; let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 25 * 1024 * 1024) { res.statusCode = 413; res.end(); return; }
      chunks.push(Buffer.from(chunk));
    }
    const target = "https://github.com/" + repo + ".git/" + operation + (service ? "?service=" + service : "");
    const headers: Record<string, string> = {};
    for (const key of ["authorization", "content-type", "accept", "git-protocol"]) {
      const value = req.headers[key]; if (typeof value === "string") headers[key] = value;
    }
    const upstream = await fetch(target, { method: req.method, headers, redirect: "error",
      body: req.method === "POST" ? Buffer.concat(chunks) : undefined, signal: AbortSignal.timeout(55000) });
    res.statusCode = upstream.status;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", upstream.headers.get("content-type") ?? "application/octet-stream");
    let received = 0;
    if (upstream.body) for await (const chunk of upstream.body) {
      received += chunk.length;
      if (received > 25 * 1024 * 1024) { res.destroy(); return; }
      res.write(chunk);
    }
    res.end();
  } catch { if (!res.headersSent) res.statusCode = 502; res.end("Git transport failed"); }
}
