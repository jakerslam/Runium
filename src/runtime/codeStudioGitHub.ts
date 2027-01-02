import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { studioBytesToDataUrl, studioDataUrlToBytes, studioMimeType, isStudioTextFile } from "./codeStudioFileContent";

export type GitHubSnapshot = { repository: string; branch: string; sha: string; tree: string; paths: string[]; scoped?: true };
export function githubRepository(input: string) {
  const match = input.trim().replace(/\.git\/?$/, "").match(/^(?:https:\/\/github\.com\/)?([a-z0-9_-]+)\/([a-z0-9_.-]+)\/?$/i);
  if (!match || match[2] === "." || match[2] === "..") throw new Error("Enter a GitHub owner/repository or HTTPS GitHub URL.");
  return match[1] + "/" + match[2];
}
/** Accept repository URLs and GitHub branch links without forwarding arbitrary URLs. */
export function parseGitHubImport(input: string): { repository: string; ref?: string } {
  const value = input.trim();
  const match = value.match(/^https:\/\/github\.com\/([^/?#]+)\/([^/?#]+)\/tree\/([^?#]+)\/?$/i);
  if (!match) return { repository: githubRepository(value) };
  const repository = githubRepository(match[1] + "/" + match[2]);
  const ref = decodeURIComponent(match[3]!);
  if (!ref || ref.length > 250 || /[\s\\]/.test(ref) || ref.split("/").some(part => !part || part === "." || part === "..")) throw new Error("Invalid GitHub branch reference.");
  return { repository, ref };
}
export type ScopedChange = { path: string; kind: "add" | "modify" | "delete"; mode: string; content?: string };
export type ScopedPublication = { repository: string; base: string; sha: string; tree: string; changes: ScopedChange[] };

async function gitBlobSha(bytes: Uint8Array) {
  const header = new TextEncoder().encode("blob " + bytes.length + "\0");
  const input = new Uint8Array(header.length + bytes.length);
  input.set(header); input.set(bytes, header.length);
  return [...new Uint8Array(await crypto.subtle.digest("SHA-1", input))].map(n => n.toString(16).padStart(2, "0")).join("");
}
function fileBytes(content: string) {
  return content.startsWith("data:") ? studioDataUrlToBytes(content) : new TextEncoder().encode(content);
}
export function validPublicationBranch(branch: string) {
  return branch.length > 0 && branch.length <= 200 && !branch.startsWith("-") && !branch.endsWith(".") &&
    !branch.includes("..") && !branch.includes("@{") && !/[\x00-\x20~^:?*\[\\]/.test(branch) &&
    branch.split("/").every(part => !!part && !part.startsWith(".") && !part.endsWith(".lock"));
}
export type GitHubRepositoryRow = { fullName: string; name: string; private: boolean; language: string | null; updatedAt: string; defaultBranch: string };
export function githubOriginLink(input: string) {
  if (!/^https:\/\/github\.com\//i.test(input)) return null;
  try {
    const name = githubRepository(input);
    return { name, url: `https://github.com/${name}` };
  } catch { return null; }
}
function pathPart(path: string) { return path.split("/").map(encodeURIComponent).join("/"); }
function validPath(path: string) {
  return !!path && !path.startsWith("/") && !path.includes("\\") && !path.split("/").some(p => !p || p === "." || p === ".." || p.toLowerCase() === ".git");
}
function encode(bytes: Uint8Array) {
  let result = "";
  for (let i = 0; i < bytes.length; i += 32768) result += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(result);
}

/** Tokens live only in the caller's memory and are sent exclusively to api.github.com. */
export function githubClient(token = "", signal?: AbortSignal) {
  async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
    const response = await fetch("https://api.github.com" + path, {
      method, redirect: "error", credentials: "omit",
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(60000)]) : AbortSignal.timeout(60000),
      headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28",
        ...(token ? { Authorization: "Bearer " + token } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) {
      if (response.status === 401) throw new Error("GitHub credentials expired or were revoked. Reconnect with a new token.");
      if (response.status === 403 || response.status === 429) throw new Error(response.headers.get("x-ratelimit-remaining") === "0" || response.status === 429
        ? "GitHub rate limit reached. Retry after the limit resets." : "GitHub denied access. Check repository permissions.");
      if (response.status === 409 || response.status === 422) throw new Error("GitHub rejected the update. Pull and review upstream changes before retrying.");
      throw new Error("GitHub request failed (" + response.status + "). Check repository access and retry.");
    }
    return await response.json() as T;
  }
  const root = (repo: string) => "/repos/" + githubRepository(repo);
  return {
    account: async () => {
      if (!token) throw new Error("Enter a GitHub token to connect an account.");
      const user = await request<{ login: string }>("/user");
      if (!user.login) throw new Error("GitHub did not return an account identity.");
      return user.login;
    },
    repositories: async (page = 1): Promise<GitHubRepositoryRow[]> => {
      if (!token || !Number.isInteger(page) || page < 1 || page > 100) throw new Error("Connect GitHub to browse repositories.");
      const rows = await request<{ full_name: string; name: string; private: boolean; language: string | null; updated_at: string; default_branch: string }[]>(
        "/user/repos?sort=updated&direction=desc&per_page=50&page=" + page);
      if (!Array.isArray(rows)) throw new Error("GitHub returned an invalid repository list.");
      return rows.map(row => ({ fullName: row.full_name, name: row.name, private: row.private, language: row.language, updatedAt: row.updated_at, defaultBranch: row.default_branch }));
    },
    verifyEmptyWritable: async (repo: string) => {
      if (!token) throw new Error("A GitHub token with Contents write access is required.");
      const info = await request<{ private?: boolean; permissions?: { push?: boolean } }>(root(repo));
      if (!info.permissions?.push || typeof info.private !== "boolean") throw new Error("GitHub has not confirmed repository visibility and write access.");
      const [branches, tags] = await Promise.all([
        request<unknown[]>(root(repo) + "/branches?per_page=1"),
        request<unknown[]>(root(repo) + "/tags?per_page=1"),
      ]);
      if (!Array.isArray(branches) || !Array.isArray(tags) || branches.length || tags.length)
        throw new Error("Repository must be empty. Import an existing repository instead.");
      return { visibility: info.private ? "private" as const : "public" as const };
    },
    branches: async (repo: string) => {
      const info = await request<{ default_branch: string }>(root(repo));
      const branches = await request<{ name: string }[]>(root(repo) + "/branches?per_page=100");
      return { defaultBranch: info.default_branch, branches: branches.map(b => b.name) };
    },
    download: async (repo: string, branch: string, base: SandboxProject, prefixes?: string[]) => {
      const repository = githubRepository(repo);
      if (prefixes && (!prefixes.length || prefixes.length > 20 || prefixes.some(p => !validPath(p) || p !== p.trim())))
        throw new Error("Enter up to 20 valid repository paths.");
      const commit = await request<{ sha: string; commit: { tree: { sha: string } } }>(root(repo) + "/commits/" + encodeURIComponent(branch));
      const tree = await request<{ truncated: boolean; tree: { path: string; type: string; sha: string; size?: number; mode: string }[] }>(
        root(repo) + "/git/trees/" + commit.commit.tree.sha + "?recursive=1");
      const contextNames = new Set(["AGENTS.md", "package.json", "pnpm-workspace.yaml", "tsconfig.json", "tsconfig.base.json", "pnpm-lock.yaml"]);
      const ancestors = new Set([""]);
      for (const prefix of prefixes ?? []) {
        const parts = prefix.split("/");
        for (let i = 1; i < parts.length; i++) ancestors.add(parts.slice(0, i).join("/"));
      }
      const included = (path: string) => !prefixes || prefixes.some(p => path === p || path.startsWith(p + "/")) ||
        (contextNames.has(path.split("/").at(-1) ?? "") && ancestors.has(path.split("/").slice(0, -1).join("/")));
      const blobs = tree.tree.filter(x => x.type === "blob" && included(x.path));
      if (tree.truncated || blobs.length > 500 || blobs.reduce((n, x) => n + (x.size ?? 0), 0) > 10 * 1024 * 1024 ||
        blobs.some(x => !validPath(x.path) || x.mode !== "100644" && x.mode !== "100755") || tree.tree.some(x => x.type === "commit" && included(x.path)))
        throw new Error("Repository exceeds limits or contains unsupported links/submodules.");
      const files: SandboxProject["files"] = [];
      // Sequential requests avoid bursts against GitHub's secondary rate limit.
      for (const blob of blobs) {
        const data = await request<{ content: string; encoding: string }>(root(repo) + "/git/blobs/" + blob.sha);
        if (data.encoding !== "base64") throw new Error("Unsupported GitHub blob encoding.");
        const bytes = Uint8Array.from(atob(data.content.replace(/\s/g, "")), c => c.charCodeAt(0));
        const content = isStudioTextFile(blob.path) ? new TextDecoder().decode(bytes) : studioBytesToDataUrl(bytes, studioMimeType(blob.path));
        files.push({ id: base.files.find(f => f.name === blob.path)?.id ?? crypto.randomUUID(), name: blob.path, content,
          lang: /\.html?$/i.test(blob.path) ? "html" : /\.css$/i.test(blob.path) ? "css" : "js" });
      }
      const dependencyPaths: string[] = [];
      if (prefixes) {
        const { scopedRelativeImports, resolveScopedImport } = await import("./scopedSourceDependencies");
        const available = new Map(tree.tree.filter(e => e.type === "blob" && validPath(e.path) &&
          ["100644", "100755"].includes(e.mode)).map(e => [e.path, e]));
        const paths = new Set(available.keys()), loaded = new Set(files.map(f => f.name));
        let bytes = blobs.reduce((sum, blob) => sum + (blob.size ?? 0), 0);
        // Breadth-first, bounded retrieval. Dependencies are context, not publication scope.
        for (let i = 0; i < files.length; i++) {
          const file = files[i]!;
          for (const specifier of scopedRelativeImports(file.content, file.name)) {
            const path = resolveScopedImport(file.name, specifier, paths);
            if (!path || loaded.has(path)) continue;
            const blob = available.get(path)!;
            if (files.length >= 500 || bytes + (blob.size ?? 0) > 10 * 1024 * 1024) continue;
            const data = await request<{ content: string; encoding: string }>(root(repo) + "/git/blobs/" + blob.sha);
            if (data.encoding !== "base64") throw new Error("Unsupported GitHub blob encoding.");
            const raw = Uint8Array.from(atob(data.content.replace(/\s/g, "")), c => c.charCodeAt(0));
            if (bytes + raw.length > 10 * 1024 * 1024) continue;
            bytes += raw.length; loaded.add(path); dependencyPaths.push(path);
            files.push({ id: crypto.randomUUID(), name: path,
              content: isStudioTextFile(path) ? new TextDecoder().decode(raw) : studioBytesToDataUrl(raw, studioMimeType(path)),
              lang: /\.html?$/i.test(path) ? "html" : /\.css$/i.test(path) ? "css" : "js" });
          }
        }
      }
      if (!files.length) throw new Error("Repository has no supported files.");
      const snapshot: GitHubSnapshot = { repository, branch, sha: commit.sha, tree: commit.commit.tree.sha, paths: blobs.map(b => b.path), ...(prefixes ? { scoped: true as const } : {}) };
      return { snapshot, project: { ...base, files, entryFile: undefined, previewDocument: undefined,
        ...(prefixes ? { sourceScope: { repository, branch, sha: commit.sha, prefixes, ...(dependencyPaths.length ? { dependencyPaths } : {}) } } : {}) } };
    },
    /** Build an explicit patch against the immutable imported commit. Context files
     * outside the requested prefixes are never published or deleted. */
    planScopedPublication: async (project: SandboxProject): Promise<ScopedPublication> => {
      const scope = project.sourceScope;
      if (!scope || !/^[a-f0-9]{40}$/i.test(scope.sha) || !scope.prefixes.length ||
        scope.prefixes.some(p => !validPath(p))) throw new Error("A valid scoped source revision is required.");
      if (project.files.some(f => f.unloaded)) throw new Error("Load all scoped files before reviewing changes.");
      const repository = githubRepository(scope.repository);
      const commit = await request<{ sha: string; commit: { tree: { sha: string } } }>(root(repository) + "/commits/" + scope.sha);
      if (commit.sha !== scope.sha) throw new Error("Imported source revision could not be verified.");
      const tree = await request<{ truncated: boolean; tree: { path: string; type: string; sha: string; mode: string }[] }>(
        root(repository) + "/git/trees/" + commit.commit.tree.sha + "?recursive=1");
      if (tree.truncated) throw new Error("Repository tree is incomplete. Scoped publication is unavailable.");
      const included = (path: string) => scope.prefixes.some(p => path === p || path.startsWith(p + "/"));
      const original = new Map(tree.tree.filter(e => included(e.path) && e.type !== "tree").map(e => [e.path, e]));
      const files = project.files.filter(f => included(f.name));
      if (files.length > 500 || new Set(files.map(f => f.name)).size !== files.length ||
        files.some(f => !validPath(f.name))) throw new Error("Invalid scoped project files.");
      const changes: ScopedChange[] = [];
      let size = 0;
      for (const file of files) {
        const old = original.get(file.name);
        if (old && (old.type !== "blob" || !["100644", "100755"].includes(old.mode)))
          throw new Error("Unsupported Git entry: " + file.name);
        const bytes = fileBytes(file.content);
        size += bytes.length;
        if (size > 10 * 1024 * 1024) throw new Error("Scoped publication exceeds 10 MiB.");
        if (old && old.sha === await gitBlobSha(bytes)) continue;
        const { assertPublishableGitFile } = await import("./codeStudioGitPublication");
        assertPublishableGitFile(file.name, bytes);
        changes.push({ path: file.name, kind: old ? "modify" : "add", mode: old?.mode ?? "100644", content: file.content });
      }
      const names = new Set(files.map(f => f.name));
      for (const [path, old] of original) {
        if (names.has(path)) continue;
        if (!validPath(path) || old.type !== "blob" || !["100644", "100755"].includes(old.mode))
          throw new Error("Unsupported Git entry: " + path);
        changes.push({ path, kind: "delete", mode: old.mode });
      }
      if (changes.length > 500) throw new Error("Too many scoped changes.");
      return { repository, base: scope.branch, sha: scope.sha, tree: commit.commit.tree.sha,
        changes: changes.sort((a, b) => a.path.localeCompare(b.path)) };
    },
    publishScopedBranch: async (project: SandboxProject, reviewed: ScopedPublication, branch: string, message: string) => {
      if (!token || !message.trim() || !validPublicationBranch(branch) || branch === reviewed.base)
        throw new Error("A token, new branch name and commit message are required.");
      const client = githubClient(token, signal);
      const fresh = await client.planScopedPublication(project);
      if (JSON.stringify(fresh) !== JSON.stringify(reviewed)) throw new Error("Source changed. Review the patch again.");
      if (!fresh.changes.length) throw new Error("There are no scoped changes to publish.");
      const prefix = root(fresh.repository);
      const current = await request<{ object: { sha: string } }>(prefix + "/git/ref/heads/" + pathPart(fresh.base));
      if (current.object.sha !== fresh.sha) throw new Error("Upstream changed. Import the latest revision before publishing.");
      const entries: { path: string; mode: string; type: string; sha: string | null }[] = [];
      for (const change of fresh.changes) {
        const sha = change.kind === "delete" ? null : (await request<{ sha: string }>(prefix + "/git/blobs", "POST",
          { content: encode(fileBytes(change.content!)), encoding: "base64" })).sha;
        entries.push({ path: change.path, mode: change.mode, type: "blob", sha });
      }
      const tree = await request<{ sha: string }>(prefix + "/git/trees", "POST", { base_tree: fresh.tree, tree: entries });
      const commit = await request<{ sha: string }>(prefix + "/git/commits", "POST", { message, tree: tree.sha, parents: [fresh.sha] });
      // Create only. An existing branch is never overwritten.
      await request(prefix + "/git/refs", "POST", { ref: "refs/heads/" + branch, sha: commit.sha });
      return { branch, sha: commit.sha };
    },
    push: async (snapshot: GitHubSnapshot, project: SandboxProject, message: string) => {
      if (snapshot.scoped || project.sourceScope) throw new Error("Scoped snapshots require reviewed upstream integration.");
      if (!token || !message.trim()) throw new Error("A GitHub token and commit message are required.");
      const prefix = root(snapshot.repository);
      const ref = await request<{ object: { sha: string } }>(prefix + "/git/ref/heads/" + pathPart(snapshot.branch));
      if (ref.object.sha !== snapshot.sha) throw new Error("Upstream changed. Pull and reconcile before pushing.");
      if (project.files.length > 500 || project.files.some(f => !validPath(f.name))) throw new Error("Invalid project paths.");
      const entries: { path: string; mode: string; type: string; sha: string | null }[] = [];
      for (const file of project.files) {
        const bytes = file.content.startsWith("data:") ? studioDataUrlToBytes(file.content) : new TextEncoder().encode(file.content);
        const blob = await request<{ sha: string }>(prefix + "/git/blobs", "POST", { content: encode(bytes), encoding: "base64" });
        entries.push({ path: file.name, mode: "100644", type: "blob", sha: blob.sha });
      }
      for (const path of snapshot.paths) if (!project.files.some(f => f.name === path)) entries.push({ path, mode: "100644", type: "blob", sha: null });
      const tree = await request<{ sha: string }>(prefix + "/git/trees", "POST", { base_tree: snapshot.tree, tree: entries });
      const commit = await request<{ sha: string }>(prefix + "/git/commits", "POST", { message, tree: tree.sha, parents: [snapshot.sha] });
      // Never force: a concurrent update must fail rather than overwrite upstream.
      await request(prefix + "/git/refs/heads/" + pathPart(snapshot.branch), "PATCH", { sha: commit.sha, force: false });
      return { ...snapshot, sha: commit.sha, tree: tree.sha, paths: project.files.map(f => f.name) };
    },
    createScopedPullRequest: async (repository: string, base: string, head: string, title: string) => {
      if (!token || !validPublicationBranch(base) || !validPublicationBranch(head) || !title.trim())
        throw new Error("A token, valid branches and a title are required.");
      return request<{ html_url: string }>(root(repository) + "/pulls", "POST", { title, base, head });
    },
    createBranch: async (snapshot: GitHubSnapshot, branch: string) => request(root(snapshot.repository) + "/git/refs", "POST",
      { ref: "refs/heads/" + branch, sha: snapshot.sha }),
  };
}
