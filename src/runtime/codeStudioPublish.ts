import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { buildPlaygroundPages } from "../components/Utilities/playgroundExport";
import { studioProjectRevisionId, studioSha256Hex } from "./codeStudioRevision";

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
  sourceRevisionId: string;
  buildId: string;
  deploymentId: string;
  artifacts: { path: string; bytes: number; sha256: string }[];
}

export interface GitHubPagesBuildStatus {
  status: string | null;
  commit: string | null;
  errorMessage: string | null;
}

export interface StudioPublicationRecord {
  id: string;
  projectId: string;
  projectName: string;
  owner: string;
  repo: string;
  branch: string;
  commitSha: string;
  deploymentId: string;
  sourceRevisionId: string;
  buildId: string;
  artifactHashes: { path: string; sha256: string; bytes: number }[];
  submittedAt: number;
  providerStatus: string | null;
  providerCommit: string | null;
  providerReportedUrl: string | null;
}

const PUBLICATION_HISTORY_KEY = "runium.project-publications.v1";

export function loadProjectPublicationHistory(projectId: string): StudioPublicationRecord[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(PUBLICATION_HISTORY_KEY) ?? "[]");
    return Array.isArray(value) ? (value as StudioPublicationRecord[]).filter(record => record.projectId === projectId).sort((a, b) => b.submittedAt - a.submittedAt) : [];
  } catch { return []; }
}

export function recordProjectPublication(record: Omit<StudioPublicationRecord, "id">): void {
  const previous: StudioPublicationRecord[] = (() => {
    try { const value: unknown = JSON.parse(localStorage.getItem(PUBLICATION_HISTORY_KEY) ?? "[]"); return Array.isArray(value) ? value as StudioPublicationRecord[] : []; }
    catch { return []; }
  })();
  const next = [{ ...record, id: crypto.randomUUID() }, ...previous.filter(item => item.commitSha !== record.commitSha || item.projectId !== record.projectId)].slice(0, 100);
  localStorage.setItem(PUBLICATION_HISTORY_KEY, JSON.stringify(next));
}

function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

function safePublishPath(path: string): boolean {
  return Boolean(path) && !path.startsWith("/") && !path.includes("\\") &&
    path.split("/").every(part => Boolean(part) && part !== "." && part !== "..") &&
    /^[a-zA-Z0-9_./-]+$/.test(path) && path !== ".runium-publish.json";
}

function staticArtifacts(project: SandboxProject, pages: { name: string; html: string }[]) {
  const artifacts = pages.map(page => ({ path: page.name, content: encodeBase64Utf8(page.html) }));
  for (const file of project.files) {
    if (/\.html?$/i.test(file.name) && !file.content.startsWith("data:")) continue;
    const isPublic = file.name.startsWith("public/");
    const isAsset = file.content.startsWith("data:");
    // Source-side configuration and notes are not deployable assets. Plaintext
    // static files must be deliberately placed in public/ before publication.
    if (!isPublic && !isAsset) continue;
    const path = isPublic ? file.name.slice(7) : file.name;
    const encoded = file.content.match(/^data:[^;,]+;base64,([a-zA-Z0-9+/]*={0,2})$/s);
    if (isAsset && !encoded) throw new Error(`Unsupported asset encoding: ${file.name}`);
    artifacts.push({ path, content: encoded ? encoded[1]! : encodeBase64Utf8(file.content) });
  }
  const names = artifacts.map(item => item.path);
  if (names.some(path => !safePublishPath(path)) || new Set(names).size !== names.length ||
    names.some(path => names.some(other => other !== path && other.startsWith(path + "/")))) {
    throw new Error("Invalid or conflicting build output path.");
  }
  return artifacts;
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
  const artifacts = staticArtifacts(project, pages);
  const sourceRevisionId = await studioProjectRevisionId(project);
  const artifactLineage = await Promise.all(artifacts.map(async artifact => {
    const binary = atob(artifact.content);
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    return { path: artifact.path, bytes: bytes.byteLength, sha256: await studioSha256Hex(bytes) };
  }));
  const buildId = await studioSha256Hex(new TextEncoder().encode(`${sourceRevisionId}\n${JSON.stringify(artifactLineage)}`));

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
    const intended = new Set(artifacts.map(item => item.path));
    if (tree.tree.some(item => [...intended].some(path =>
      (item.path === path && (!previousPaths.includes(path) || item.type !== "blob")) ||
      (path.startsWith(item.path + "/") && item.type !== "tree") ||
      item.path.startsWith(path + "/")
    ))) {
      throw new Error("A build output conflicts with an unrelated file, directory, or symlink.");
    }
  }

  // 2. Create blobs for compiled pages and explicit static assets
  const treeItems: { path: string; mode: "100644"; type: "blob"; sha: string }[] = [];
  for (const artifact of artifacts) {
    signal?.throwIfAborted();
    const blobRes = await fetch(`${apiBase}/git/blobs`, {
      method: "POST",
      headers,
      signal,
      body: JSON.stringify({ content: artifact.content, encoding: "base64" }),
    });
    if (!blobRes.ok) throw new Error(`Failed to upload ${artifact.path} (${blobRes.status}).`);
    const blob = (await blobRes.json()) as { sha: string };
    treeItems.push({ path: artifact.path, mode: "100644", type: "blob", sha: blob.sha });
  }

  const manifestJson = JSON.stringify({
    managedBy: "runium",
    projectId: project.id,
    deploymentId,
    projectName: project.name,
    publishedAt: new Date().toISOString(),
    sourceRevisionId,
    buildId,
    artifacts: artifactLineage,
    pages: artifacts.map(item => item.path),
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
    sourceRevisionId,
    buildId,
    deploymentId,
    artifacts: artifactLineage,
  };
}

export interface GitHubRepoSummary {
  owner: string;
  name: string;
  fullName: string;
  defaultBranch: string;
  private: boolean;
  canPush: boolean;
}

export interface GitHubPagesStatus {
  configured: boolean;
  url: string | null;
  status: string | null;
  branch: string | null;
  path: string | null;
  latestBuild: GitHubPagesBuildStatus | null;
}

export async function listGitHubRepositories(
  token: string,
  signal?: AbortSignal,
): Promise<GitHubRepoSummary[]> {
  if (!token.trim()) throw new Error("GitHub token is required.");
  const res = await fetch("https://api.github.com/user/repos?per_page=100&sort=updated", {
    headers: {
      Authorization: `Bearer ${token.trim()}`,
      Accept: "application/vnd.github+json",
    },
    signal,
  });
  if (!res.ok) {
    throw new Error(res.status === 401 ? "GitHub token is invalid or expired." : `Failed to list repositories (${res.status}).`);
  }
  const rows = (await res.json()) as Array<{
    name: string;
    full_name: string;
    default_branch: string;
    private: boolean;
    owner?: { login?: string };
    permissions?: { push?: boolean };
  }>;
  return rows
    .filter((row) => row.owner?.login && row.name)
    .map((row) => ({
      owner: row.owner!.login!,
      name: row.name,
      fullName: row.full_name,
      defaultBranch: row.default_branch,
      private: Boolean(row.private),
      canPush: row.permissions?.push !== false,
    }));
}

export async function getGitHubPagesStatus(
  target: Pick<PublishTarget, "owner" | "repo" | "token">,
  signal?: AbortSignal,
): Promise<GitHubPagesStatus> {
  if (!target.owner.trim() || !target.repo.trim()) throw new Error("Repository owner and name are required.");
  if (!target.token.trim()) throw new Error("GitHub token is required.");
  const res = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/pages`,
    {
      headers: {
        Authorization: `Bearer ${target.token.trim()}`,
        Accept: "application/vnd.github+json",
      },
      signal,
    },
  );
  if (res.status === 404) {
    return { configured: false, url: null, status: null, branch: null, path: null, latestBuild: null };
  }
  if (!res.ok) {
    throw new Error(
      res.status === 401
        ? "GitHub token is invalid or expired."
        : res.status === 403
          ? "Insufficient permissions to inspect GitHub Pages status."
          : `Failed to inspect GitHub Pages status (${res.status}).`,
    );
  }
  const data = (await res.json()) as {
    html_url?: string;
    status?: string | null;
    source?: { branch?: string; path?: string };
  };
  let latestBuild: GitHubPagesBuildStatus | null = null;
  try {
    const buildResponse = await fetch(`https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/pages/builds/latest`, {
      headers: { Authorization: `Bearer ${target.token.trim()}`, Accept: "application/vnd.github+json" },
      signal,
    });
    if (buildResponse.ok) {
      const build = await buildResponse.json() as { status?: string; commit?: string; error?: { message?: string | null } };
      latestBuild = { status: build.status ?? null, commit: build.commit ?? null, errorMessage: build.error?.message ?? null };
    }
  } catch { /* Pages configuration remains useful if the build-status request is unavailable. */ }
  return {
    configured: true,
    url: data.html_url ?? null,
    status: data.status ?? null,
    branch: data.source?.branch ?? null,
    path: data.source?.path ?? null,
    latestBuild,
  };
}
