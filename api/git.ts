import type { IncomingMessage, ServerResponse } from "node:http";

export const config = { api: { bodyParser: false } };

/** Vercel Serverless Functions enforce a 4.5 MiB payload limit; cap transfers at 4 MiB. */
export const MAX_GIT_TRANSFER_BYTES = 4 * 1024 * 1024;
export const GIT_GATEWAY_TIMEOUT_MS = 55_000;

const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 60;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string, now = Date.now()): boolean {
  const bucket = rateBuckets.get(ip);
  if (!bucket || now >= bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    if (rateBuckets.size > 1000) {
      for (const [key, entry] of rateBuckets) {
        if (now >= entry.resetAt) rateBuckets.delete(key);
      }
    }
    return true;
  }
  bucket.count += 1;
  return bucket.count <= RATE_LIMIT_MAX;
}

function isSameOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin || typeof origin !== "string") return true;
  const host = req.headers.host;
  if (!host || typeof host !== "string") return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** GitHub smart HTTP only; never follow redirects or accept arbitrary destinations. */
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Vary", "Authorization");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");

  if (!isSameOrigin(req)) {
    res.statusCode = 403;
    res.end("Cross-origin Git gateway requests are not permitted.");
    return;
  }

  const clientIp = (typeof req.headers["x-forwarded-for"] === "string"
    ? req.headers["x-forwarded-for"].split(",")[0]?.trim()
    : req.socket?.remoteAddress) || "unknown";
  if (!checkRateLimit(clientIp)) {
    res.statusCode = 429;
    res.setHeader("Retry-After", "60");
    res.end("Git gateway rate limit exceeded. Try again shortly.");
    return;
  }

  const url = new URL(req.url ?? "/", "https://runium.invalid");
  const repo = url.searchParams.get("repo") ?? "";
  const service = url.searchParams.get("service");
  const operation = url.searchParams.get("op");
  if (
    !/^[a-z0-9_-]+\/[a-z0-9_.-]+$/i.test(repo) ||
    repo.includes("..") ||
    !["info/refs", "git-upload-pack", "git-receive-pack"].includes(operation ?? "") ||
    (operation === "info/refs"
      ? req.method !== "GET" || !["git-upload-pack", "git-receive-pack"].includes(service ?? "")
      : req.method !== "POST")
  ) {
    res.statusCode = 400;
    res.end("Invalid Git request");
    return;
  }

  try {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_GIT_TRANSFER_BYTES) {
        res.statusCode = 413;
        res.end("Git request exceeds the 4 MiB gateway transfer limit.");
        return;
      }
      chunks.push(Buffer.from(chunk));
    }
    const target = `https://github.com/${repo}.git/${operation}${service ? `?service=${service}` : ""}`;
    const headers: Record<string, string> = {};
    for (const key of ["authorization", "content-type", "accept", "git-protocol"]) {
      const value = req.headers[key];
      if (typeof value === "string") headers[key] = value;
    }
    const upstream = await fetch(target, {
      method: req.method,
      headers,
      redirect: "error",
      body: req.method === "POST" ? Buffer.concat(chunks) : undefined,
      signal: AbortSignal.timeout(GIT_GATEWAY_TIMEOUT_MS),
    });
    const responseChunks: Buffer[] = [];
    let received = 0;
    if (upstream.body) {
      const reader = upstream.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        if (received > MAX_GIT_TRANSFER_BYTES) {
          await reader.cancel().catch(() => undefined);
          res.statusCode = 413;
          res.end("Git repository exceeds the 4 MiB gateway transfer limit.");
          return;
        }
        responseChunks.push(Buffer.from(value));
      }
    }
    res.statusCode = upstream.status;
    res.setHeader("Content-Type", upstream.headers.get("content-type") ?? "application/octet-stream");
    res.end(Buffer.concat(responseChunks));
  } catch (error) {
    if (!res.headersSent) {
      const isTimeout = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
      res.statusCode = isTimeout ? 504 : 502;
    }
    res.end(res.statusCode === 504 ? "Git upstream request timed out." : "Git transport failed");
  }
}
