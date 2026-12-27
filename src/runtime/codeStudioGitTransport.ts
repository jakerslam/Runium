import type { GitHttpRequest, GitHttpResponse } from "isomorphic-git";

export function publicGitUrl(input: string): string {
  const url = new URL(input);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || url.port ||
    !/^[a-z0-9.-]+$/i.test(url.hostname) || !url.hostname.includes(".") ||
    /^(?:localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(?:1[6-9]|2\d|3[01])\.)/i.test(url.hostname) ||
    !/^\/[a-z0-9._/-]+\.git$/i.test(url.pathname) || url.pathname.includes("..")) throw new Error("Use a public HTTPS repository URL ending in .git, without credentials.");
  return url.href;
}

export function githubGitHttp(repository: string, signal?: AbortSignal) {
  const base = publicGitUrl(repository).replace(/\/$/, "");
  const match = /^https:\/\/github\.com\/([a-z0-9_-]+\/[a-z0-9_.-]+)\.git$/i.exec(base);
  if (!match || match[1]!.includes("..")) throw new Error("Only GitHub repositories are supported by this transport.");
  return { request: async ({ url, method, headers, body }: GitHttpRequest): Promise<GitHttpResponse> => {
    if (!url.startsWith(base + "/")) throw new Error("Git destination outside selected repository.");
    const suffix = url.slice(base.length + 1);
    const [op, query] = suffix.split("?");
    if (!["info/refs", "git-upload-pack", "git-receive-pack"].includes(op!)) throw new Error("Unsupported Git operation.");
    const service = new URLSearchParams(query).get("service");
    const params = new URLSearchParams({ repo: match[1]!, op: op! });
    if (service) params.set("service", service);
    const chunks: Uint8Array[] = []; let size = 0;
    if (body) for await (const chunk of body) {
      size += chunk.length; if (size > 25 * 1024 * 1024) throw new Error("Git upload exceeds 25 MiB.");
      chunks.push(chunk);
    }
    const response = await fetch("/api/git?" + params, { method, headers, redirect: "error", credentials: "omit",
      body: chunks.length ? new Blob(chunks as BlobPart[]) : undefined,
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(60000)]) : AbortSignal.timeout(60000) });
    if (response.status === 413) {
      await response.body?.cancel().catch(() => undefined);
      throw new Error("Git transfer exceeds the 4 MiB gateway limit. Import a source ZIP or use an authorized local Git workflow.");
    }
    async function* stream() {
      const reader = response.body?.getReader(); if (!reader) return;
      let bytes = 0;
      try { for (;;) {
        const part = await reader.read(); if (part.done) break;
        bytes += part.value.length; if (bytes > 25 * 1024 * 1024) throw new Error("Git download exceeds 25 MiB.");
        yield part.value;
      } } finally { await reader.cancel().catch(() => undefined); }
    }
    return { url, method, statusCode: response.status, statusMessage: response.statusText,
      headers: Object.fromEntries(response.headers.entries()), body: stream() };
  } };
}

/** Direct CORS transport only. Never forward credentials or follow redirects. */
export function boundedGitHttp(repository: string, signal?: AbortSignal) {
  const base = publicGitUrl(repository).replace(/\/$/, "");
  let bytes = 0;
  return { request: async ({ url, method, headers, body }: GitHttpRequest): Promise<GitHttpResponse> => {
    if (!(url === base || url.startsWith(base + "/"))) throw new Error("Git transport destination is outside the selected repository.");
    const chunks: Uint8Array[] = [];
    if (body) for await (const chunk of body) chunks.push(chunk);
    const response = await fetch(url, { method, headers, body: chunks.length ? new Blob(chunks as BlobPart[]) : undefined,
      credentials: "omit", redirect: "error", signal: signal ?? AbortSignal.timeout(60_000) });
    async function* stream() {
      const reader = response.body?.getReader();
      if (!reader) return;
      try {
        for (;;) {
          const part = await reader.read();
          if (part.done) break;
          bytes += part.value.byteLength;
          if (bytes > 25 * 1024 * 1024) throw new Error("Repository transfer exceeds 25 MiB.");
          yield part.value;
        }
      } finally { await reader.cancel().catch(() => undefined); }
    }
    return { url: response.url, method, statusCode: response.status, statusMessage: response.statusText,
      headers: Object.fromEntries(response.headers.entries()), body: stream() };
  } };
}
