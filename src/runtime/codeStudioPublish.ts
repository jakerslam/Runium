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
 * Atomically publish compiled static build artifacts (never raw source files or credentials)
 * to a user-authorized GitHub repository branch using the GitHub Git Data API.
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

  // 1. Check existing branch ref
  const refRes = await fetch(`${apiBase}/git/ref/heads/${encodeURIComponent(branch)}`, { headers, signal });
  const parentSha = refRes.ok ? ((await refRes.json()) as { object?: { sha?: string } }).object?.sha : undefined;

  // 2. Create blobs for all compiled pages
  const treeItems: { path: string; mode: "100644"; type: "blob"; sha: string }[] = [];
  for (const page of pages) {
    signal?.throwIfAborted();
    const blobRes = await fetch(`${apiBase}/git/blobs`, {
      method: "POST",
      headers,
      signal,
      body: JSON.stringify({ content: encodeBase64Utf8(page.html), encoding: "base64" }),
    });
    if (!blobRes.ok) throw new Error(`Failed to upload ${page.name} (${blobRes.status}).`);
    const blob = (await blobRes.json()) as { sha: string };
    treeItems.push({ path: page.name.replace(/^\/+/, ""), mode: "100644", type: "blob", sha: blob.sha });
  }

  // 3. Create tree
  const treeRes = await fetch(`${apiBase}/git/trees`, {
    method: "POST",
    headers,
    signal,
    body: JSON.stringify({ tree: treeItems }),
  });
  if (!treeRes.ok) throw new Error(`Failed to create deployment tree (${treeRes.status}).`);
  const tree = (await treeRes.json()) as { sha: string };

  // 4. Create single atomic commit
  const commitRes = await fetch(`${apiBase}/git/commits`, {
    method: "POST",
    headers,
    signal,
    body: JSON.stringify({
      message: target.message || `Publish ${project.name} (${pages.length} page${pages.length === 1 ? "" : "s"})`,
      tree: tree.sha,
      ...(parentSha ? { parents: [parentSha] } : {}),
    }),
  });
  if (!commitRes.ok) throw new Error(`Failed to create deployment commit (${commitRes.status}).`);
  const commit = (await commitRes.json()) as { sha: string };

  // 5. Create or update branch ref
  const updateRes = parentSha
    ? await fetch(`${apiBase}/git/refs/heads/${encodeURIComponent(branch)}`, {
        method: "PATCH",
        headers,
        signal,
        body: JSON.stringify({ sha: commit.sha, force: false }),
      })
    : await fetch(`${apiBase}/git/refs`, {
        method: "POST",
        headers,
        signal,
        body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: commit.sha }),
      });
  if (!updateRes.ok) throw new Error(`Failed to update ${branch} ref (${updateRes.status}).`);

  return {
    url: `https://${target.owner}.github.io/${target.repo}/`,
    commitSha: commit.sha,
    branch,
    pagesCount: pages.length,
    publishedAt: Date.now(),
  };
}
