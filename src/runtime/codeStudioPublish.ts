import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { buildPlaygroundPages } from "../components/Utilities/playgroundExport";

export interface PublishTarget {
  owner: string;
  repo: string;
  branch?: string;
  token: string;
  message?: string;
}

export interface PublishResult {
  url: string;
  commitSha: string;
  branch: string;
  pagesCount: number;
  publishedAt: number;
}

function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

/**
 * Publish the exact compiled static build artifacts (never raw source files or credentials)
 * to a user-authorized GitHub repository's gh-pages branch.
 */
export async function publishProjectToGitHubPages(
  project: SandboxProject,
  target: PublishTarget,
  signal?: AbortSignal,
): Promise<PublishResult> {
  if (!/^[a-z0-9_-]+$/i.test(target.owner) || !/^[a-z0-9_.-]+$/i.test(target.repo)) {
    throw new Error("Invalid GitHub repository owner or name.");
  }
  if (!target.token.trim()) {
    throw new Error("GitHub token is required to publish.");
  }
  const branch = target.branch?.trim() || "gh-pages";
  const pages = await buildPlaygroundPages(project, signal);
  if (!pages.length) throw new Error("Build produced no HTML pages to publish.");

  const headers = {
    Authorization: `Bearer ${target.token}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
  };
  const apiBase = `https://api.github.com/repos/${target.owner}/${target.repo}`;
  let lastSha = "";

  for (const page of pages) {
    signal?.throwIfAborted();
    const cleanPath = page.name.replace(/^\/+/, "");
    const contentUrl = `${apiBase}/contents/${cleanPath}?ref=${encodeURIComponent(branch)}`;
    const existingRes = await fetch(contentUrl, { headers, signal });
    const existingSha = existingRes.ok ? ((await existingRes.json()) as { sha?: string }).sha : undefined;

    const putRes = await fetch(`${apiBase}/contents/${cleanPath}`, {
      method: "PUT",
      headers,
      signal,
      body: JSON.stringify({
        message: target.message || `Publish ${project.name} (${cleanPath})`,
        content: encodeBase64Utf8(page.html),
        branch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    });
    if (!putRes.ok) {
      throw new Error(`GitHub Pages publish failed for ${cleanPath} (${putRes.status}).`);
    }
    const putData = (await putRes.json()) as { commit?: { sha?: string } };
    if (putData.commit?.sha) lastSha = putData.commit.sha;
  }

  return {
    url: `https://${target.owner}.github.io/${target.repo}/`,
    commitSha: lastSha,
    branch,
    pagesCount: pages.length,
    publishedAt: Date.now(),
  };
}
