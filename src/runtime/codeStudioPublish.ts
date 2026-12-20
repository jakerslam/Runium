import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { buildPlaygroundPages } from "../components/Utilities/playgroundExport";

export interface PublishTarget {
  owner: string;
  repo: string;
  branch?: string;
  token: string;
  message?: string;
  allowSourceBranch?: boolean;
  allowReplaceUnrelated?: boolean;
  /** Explicitly adopt an older Runium deployment that has no durable project ID. */
  allowLegacyAdoption?: boolean;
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
  if (!target.allowSourceBranch && ["main", "master"].includes(branch.toLowerCase())) {
    throw new Error(`Refusing to publish directly to source branch "${branch}". Use a dedicated publishing branch like "gh-pages".`);
  }
  const headers = {
    Authorization: `Bearer ${target.token}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
  };
  const apiBase = `https://api.github.com/repos/${target.owner}/${target.repo}`;
  const repoResponse = await fetch(apiBase, { headers, signal });
  if (!repoResponse.ok) throw new Error("Cannot verify repository permissions or default branch.");
  const repository = await repoResponse.json() as { default_branch?: string; permissions?: { push?: boolean } };
  if (!repository.default_branch || repository.permissions?.push !== true) throw new Error("Repository push permission and default branch are required.");
  if (branch === repository.default_branch) throw new Error("Refusing to publish to the repository default branch.");
  const pages = await buildPlaygroundPages(project, signal);
  if (!pages.length) throw new Error("Build produced no HTML pages to publish.");

  // 1. Check existing branch ref
  const refRes = await fetch(`${apiBase}/git/ref/heads/${encodeURIComponent(branch)}`, { headers, signal });
  if (refRes.status === 401 || refRes.status === 403) {
    throw new Error(`GitHub authorization failed (${refRes.status}). Verify token permissions.`);
  }
  if (refRes.status === 429) {
    throw new Error("GitHub API rate limit reached. Try again shortly.");
  }
  if (!refRes.ok && refRes.status !== 404) throw new Error("Cannot verify publishing branch.");
  const parentSha = refRes.ok ? ((await refRes.json()) as { object?: { sha?: string } }).object?.sha : undefined;
  if (refRes.ok && !parentSha) throw new Error("Invalid publishing branch response.");
  let previousPaths: string[] = [];
  let baseTree: string | undefined;
  let deploymentId: string = crypto.randomUUID();
  if (parentSha) {
    const commitResponse = await fetch(`${apiBase}/git/commits/${encodeURIComponent(parentSha)}`, { headers, signal });
    if (!commitResponse.ok) throw new Error("Cannot verify existing deployment tree.");
    baseTree = ((await commitResponse.json()) as { tree?: { sha?: string } }).tree?.sha;
    if (!baseTree) throw new Error("Invalid existing deployment tree.");
    const manifestCheck = await fetch(`${apiBase}/contents/.runium-publish.json?ref=${encodeURIComponent(branch)}`, { headers, signal });
    if (!manifestCheck.ok) throw new Error("Existing branch is not verifiably managed by Runium.");
    const envelope = await manifestCheck.json() as { content?: string; encoding?: string };
    if (envelope.encoding !== "base64" || !envelope.content) throw new Error("Invalid deployment manifest.");
    let manifest: { managedBy?: string; projectId?: string; deploymentId?: string; projectName?: string; pages?: unknown };
    try { manifest = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(envelope.content.replace(/\s/g, "")), c => c.charCodeAt(0)))); }
    catch { throw new Error("Invalid deployment manifest."); }
    if (manifest.managedBy !== "runium" || !Array.isArray(manifest.pages) ||
      manifest.pages.some(p => typeof p !== "string" || !/^[a-zA-Z0-9_./-]+$/.test(p) || p.startsWith("/") || p.split("/").includes("..") || p === ".runium-publish.json"))
      throw new Error("Invalid or untrusted deployment manifest.");
    if (manifest.projectId) {
      if (manifest.projectId !== project.id) throw new Error("Deployment belongs to a different Runium project.");
    } else if (!target.allowLegacyAdoption || manifest.projectName !== project.name) {
      throw new Error("Legacy deployment has no durable project identity. Explicitly authorize adoption, or publish to a new branch.");
    }
    if (manifest.deploymentId) deploymentId = manifest.deploymentId;
    previousPaths = manifest.pages as string[];
    const treeResponse = await fetch(`${apiBase}/git/trees/${encodeURIComponent(baseTree)}?recursive=1`, { headers, signal });
    if (!treeResponse.ok) throw new Error("Cannot inspect existing repository files.");
    const tree = await treeResponse.json() as { truncated?: boolean; tree?: { path: string; type: string }[] };
    if (tree.truncated || !Array.isArray(tree.tree)) throw new Error("Incomplete repository tree; refusing to publish.");
    const intended = new Set(pages.map(p => p.name));
    if (tree.tree.some(item => [...intended].some(path =>
      (item.path === path && (!previousPaths.includes(path) || item.type !== "blob")) ||
      (path.startsWith(item.path + "/") && item.type !== "tree") ||
      item.path.startsWith(path + "/")
    ))) {
      throw new Error("A build output conflicts with an unrelated file, directory, or symlink.");
    }
  }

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

  const manifestJson = JSON.stringify({
    managedBy: "runium",
    projectId: project.id,
    deploymentId,
    projectName: project.name,
    publishedAt: new Date().toISOString(),
    pages: pages.map(p => p.name.replace(/^\/+/, "")),
  }, null, 2);
  const manifestBlobRes = await fetch(`${apiBase}/git/blobs`, {
    method: "POST",
    headers,
    signal,
    body: JSON.stringify({ content: encodeBase64Utf8(manifestJson), encoding: "base64" }),
  });
  if (!manifestBlobRes.ok) throw new Error(`Failed to upload deployment manifest (${manifestBlobRes.status}).`);
  const manifestBlob = (await manifestBlobRes.json()) as { sha: string };
  treeItems.push({ path: ".runium-publish.json", mode: "100644", type: "blob", sha: manifestBlob.sha });

  // 3. Create tree
  const treeRes = await fetch(`${apiBase}/git/trees`, {
    method: "POST",
    headers,
    signal,
    body: JSON.stringify({ ...(baseTree ? { base_tree: baseTree } : {}), tree: [
      ...treeItems, ...previousPaths.filter(path => !treeItems.some(item => item.path === path)).map(path => ({ path, mode: "100644", type: "blob", sha: null })),
    ] }),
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
