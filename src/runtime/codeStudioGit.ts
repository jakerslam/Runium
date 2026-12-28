import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { projectPath } from "./codeStudioFilesystem";
import { strToU8, zipSync } from "fflate";
import { readCodeArchive } from "../components/Utilities/codeStudioArchive";
import { isStudioTextFile, studioBytesToDataUrl, studioDataUrlToBytes, studioMimeType } from "./codeStudioFileContent";
import { boundedGitHttp, publicGitUrl, githubGitHttp } from "./codeStudioGitTransport";
import { applyStudioTextHunks, createStudioTextHunks } from "./studioGitHunks";
import { withDurableStudioGit } from "./studioGitDurableFs";
import type LightningFS from "@isomorphic-git/lightning-fs";

export type StudioMergeConflict = { path: string; base: string; ours: string; theirs: string };
export type StudioMergeResolution = { path: string; content: string };
export type StudioMergePlan = { ours: string; theirs: string; oursOid: string; theirsOid: string; conflicts: StudioMergeConflict[] };

/** Local Git repository per project. Explicit snapshots never overwrite the editor implicitly. */
async function createStudioGit(project: SandboxProject, fs: InstanceType<typeof LightningFS>) {
  // isomorphic-git expects Buffer in browser builds. Load it only for Git.
  if (!(globalThis as typeof globalThis & { Buffer?: unknown }).Buffer) {
    const { Buffer } = await import("buffer");
    (globalThis as typeof globalThis & { Buffer?: unknown }).Buffer = Buffer;
  }
  const { default: git } = await import("isomorphic-git");
  const p = fs.promises;
  const dir = "/project";
  const exists = async (path: string) => { try { await p.stat(path); return true; } catch { return false; } };
  const mkdir = async (path: string) => {
    let current = "";
    for (const part of path.split("/").filter(Boolean)) {
      current += "/" + part;
      if (!(await exists(current))) await p.mkdir(current);
    }
  };
  await mkdir(dir);
  const initialized = await exists(dir + "/.git");
  const safePath = (name: string) => {
    const path = projectPath(name).slice(1);
    if (!path || path.split("/").some(part => part.toLowerCase() === ".git")) throw new Error("Reserved Git path.");
    return path;
  };
  // isomorphic-git's merge driver can receive only a basename. Never guess
  // between identically named files in different directories.
  const mergePaths = async (ours: string, theirs: string) => {
    const paths = new Set([...(await git.listFiles({ fs, dir, ref: ours })), ...(await git.listFiles({ fs, dir, ref: theirs }))]);
    return (name: string) => {
      if (name.includes("/") && paths.has(name)) return safePath(name);
      const matches = [...paths].filter(path => path.split("/").at(-1) === name);
      if (matches.length !== 1) throw new Error("Ambiguous merge driver path: " + name);
      return safePath(matches[0]!);
    };
  };
  const materializeMerge = async (branch: string) => {
    const tracked = await git.listFiles({ fs, dir });
    const oid = await git.resolveRef({ fs, dir, ref: branch });
    const committed = await git.listFiles({ fs, dir, ref: oid });
    await git.checkout({ fs, dir, ref: branch, force: true });
    for (const path of tracked) {
      if (committed.includes(path)) continue;
      const target = dir + "/" + safePath(path);
      if (await exists(target)) await p.unlink(target);
      await git.remove({ fs, dir, filepath: path });
    }
    for (const path of committed) {
      const target = dir + "/" + safePath(path);
      await mkdir(target.slice(0, target.lastIndexOf("/")));
      const { blob } = await git.readBlob({ fs, dir, oid, filepath: path });
      await p.writeFile(target, blob);
      await git.add({ fs, dir, filepath: path });
    }
  };
  const sync = async (currentProject: SandboxProject) => {
    if (!initialized && !(await exists(dir + "/.git"))) await git.init({ fs, dir, defaultBranch: "main" });
    const names = new Set(currentProject.files.map(file => safePath(file.name)));
    for (const file of currentProject.files) {
      const path = safePath(file.name);
      await mkdir(dir + "/" + path.split("/").slice(0, -1).join("/"));
      const content = file.content.startsWith("data:") ? studioDataUrlToBytes(file.content) : file.content;
      await p.writeFile(dir + "/" + path, content);
    }
    const matrix = await git.statusMatrix({ fs, dir });
    for (const [path, , work] of matrix) {
      if (work !== 0 && !names.has(path)) await p.unlink(dir + "/" + path);
    }
  };
  const indexEntry = async (filepath: string) => {
    const entry = await git.walk({ fs, dir, trees: [git.STAGE()], map: async (path, [item]) => {
      if (path !== filepath || !item || await item.type() !== "blob") return undefined;
      return { oid: await item.oid(), mode: await item.mode() };
    } });
    return entry.find((value: { oid: string; mode: number } | undefined): value is { oid: string; mode: number } => !!value);
  };
  const hunkPlan = async (current: SandboxProject, raw: string, direction: "stage" | "unstage") => {
    const path = safePath(raw), index = await indexEntry(path);
    const file = current.files.find(item => item.name === path);
    if (!index || !file || file.content.startsWith("data:")) throw new Error("Hunks require an existing tracked text file.");
    const decode = (bytes: Uint8Array) => new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const before = decode((await git.readBlob({ fs, dir, oid: index.oid })).blob);
    let after = file.content;
    if (direction === "unstage") {
      const oid = await git.resolveRef({ fs, dir, ref: "HEAD" });
      after = decode((await git.readBlob({ fs, dir, oid, filepath: path })).blob);
    }
    return { path, direction, oid: index.oid, before, after, hunks: createStudioTextHunks(before, after) };
  };
  const validatePublicationHistory = async () => {
    const { assertPublishableGitFile } = await import("./codeStudioGitPublication");
    const branch = await git.currentBranch({ fs, dir, fullname: false });
    if (!branch) throw new Error("Create and commit a local branch first.");
    const history = await git.log({ fs, dir, ref: branch, depth: 101 });
    if (!history.length || history.length > 100) throw new Error("Publication requires 1 to 100 local commits.");
    const checked = new Set<string>();
    let total = 0;
    for (const commit of history) {
      const paths = await git.listFiles({ fs, dir, ref: commit.oid });
      for (const path of paths) {
        const key = commit.commit.tree + ":" + path;
        if (checked.has(key)) continue;
        if (checked.size >= 2000) throw new Error("Git history exceeds the publication review limit.");
        checked.add(key);
        const { blob } = await git.readBlob({ fs, dir, oid: commit.oid, filepath: safePath(path) });
        total += blob.length;
        if (total > 25 * 1024 * 1024) throw new Error("Git history exceeds the publication review limit.");
        assertPublishableGitFile(path, blob);
      }
    }
  };
  // LightningFS 4.6.2 writes file bodies immediately but debounces its
  // filesystem metadata (including Git refs) for 500ms. A success result
  // must await the durable filesystem transaction in withDurableStudioGit.
  const durable = <Args extends unknown[], Result>(operation: (...args: Args) => Promise<Result>) =>
    async (...args: Args): Promise<Result> => {
      // withDurableStudioGit persists the filesystem after this operation returns.
      return operation(...args);
    };
  const repository = {
    isRepository: () => exists(dir + "/.git/HEAD"),
    remoteBranch: async () => {
      const branch = await git.currentBranch({ fs, dir, fullname: false });
      if (!branch) throw new Error("Select a local branch first.");
      const ref = "refs/remotes/origin/" + branch;
      await git.resolveRef({ fs, dir, ref });
      return ref;
    },
    cloneGitHub: async (input: string, ref: string | undefined, token: string, signal?: AbortSignal, fullHistory = false) => {
      const { githubRepository } = await import("./codeStudioGitHub");
      const url = "https://github.com/" + githubRepository(input) + ".git";
      if (await exists(dir + "/.git")) throw new Error("Clone requires a new project.");
      try {
        await git.clone({ fs, dir, url, ref: ref || undefined, http: githubGitHttp(url, signal),
          singleBranch: !fullHistory, ...(fullHistory ? {} : { depth: 1 }), noTags: !fullHistory,
          onAuth: () => token ? { username: "x-access-token", password: token } : { cancel: true } });
      } catch (error) {
        const remove = async (path: string): Promise<void> => {
          const stat = await p.stat(path);
          if (!stat.isDirectory()) { await p.unlink(path); return; }
          for (const name of await p.readdir(path)) await remove(path + "/" + name);
          await p.rmdir(path);
        };
        if (await exists(dir)) for (const name of await p.readdir(dir)) await remove(dir + "/" + name);
        try { await p.flush(); } catch (cleanupError) {
          throw new AggregateError([error, cleanupError], "Clone failed and cleanup could not be persisted.");
        }
        throw error;
      }
    },
    remoteStatus: async () => {
      const branch = await git.currentBranch({ fs, dir, fullname: false });
      const url = await git.getConfig({ fs, dir, path: "remote.origin.url" });
      const commits = branch && typeof url === "string"
        ? await git.log({ fs, dir, ref: branch }).catch(() => []) : [];
      const remote = branch ? await git.resolveRef({ fs, dir, ref: "refs/remotes/origin/" + branch }).catch(() => null) : null;
      const remoteCommits = remote ? await git.log({ fs, dir, ref: remote }).catch(() => []) : [];
      const headIds = new Set(commits.map(c => c.oid));
      const remoteIds = new Set(remoteCommits.map(c => c.oid));
      return { branch: typeof branch === "string" ? branch : "", url: typeof url === "string" ? url : "", remote,
        ahead: remote ? commits.filter(c => !remoteIds.has(c.oid)).length : null,
        behind: remote ? remoteCommits.filter(c => !headIds.has(c.oid)).length : null };
    },
    fetchGitHub: async (token: string, signal?: AbortSignal) => {
      const url = await git.getConfig({ fs, dir, path: "remote.origin.url" });
      if (typeof url !== "string") throw new Error("No origin configured.");
      return git.fetch({ fs, dir, url, remote: "origin", http: githubGitHttp(url, signal), tags: false,
        onAuth: () => token ? { username: "x-access-token", password: token } : { cancel: true } });
    },
    pullGitHub: async (currentProject: SandboxProject) => {
      await sync(currentProject);
      const matrix = await git.statusMatrix({ fs, dir });
      if (matrix.some(([, h, w, s]) => h !== 1 || w !== 1 || s !== 1)) throw new Error("Commit changes before pulling.");
      const branch = await git.currentBranch({ fs, dir, fullname: false });
      if (!branch) throw new Error("Select a branch first.");
      const result = await git.merge({ fs, dir, ours: branch, theirs: "refs/remotes/origin/" + branch, fastForwardOnly: true, abortOnConflict: true });
      await materializeMerge(branch);
      return result;
    },
    connectEmptyGitHub: async (input: string, token: string) => {
      const { githubClient, githubRepository } = await import("./codeStudioGitHub");
      const repository = githubRepository(input);
      if (await git.getConfig({ fs, dir, path: "remote.origin.url" }))
        throw new Error("This project already has an origin. Its connection was preserved.");
      await validatePublicationHistory();
      await githubClient(token).verifyEmptyWritable(repository);
      await git.addRemote({ fs, dir, remote: "origin", url: "https://github.com/" + repository + ".git" });
      await git.setConfig({ fs, dir, path: "runium.publicationGuard", value: "true" });
    },
    pushGitHub: async (token: string, signal?: AbortSignal) => {
      if (!token) throw new Error("Connect with a GitHub token before pushing.");
      if (await git.getConfig({ fs, dir, path: "runium.publicationGuard" }) === "true") await validatePublicationHistory();
      const url = await git.getConfig({ fs, dir, path: "remote.origin.url" });
      const branch = await git.currentBranch({ fs, dir, fullname: false });
      if (typeof url !== "string" || !branch) throw new Error("Origin and branch are required.");
      const http = githubGitHttp(url, signal);
      const auth = () => ({ username: "x-access-token", password: token });
      const result = await git.push({ fs, dir, remote: "origin", ref: branch, http, onAuth: auth, force: false });
      if (!result.ok) throw new Error("Push rejected by GitHub.");
      const remote = await git.getRemoteInfo({ url, http, onAuth: auth });
      const expected = await git.resolveRef({ fs, dir, ref: branch });
      if (remote.refs?.heads?.[branch] !== expected) throw new Error("Push could not be verified. Fetch before retrying.");
      await git.fetch({ fs, dir, url, remote: "origin", http, tags: false, onAuth: auth });
      return expected;
    },
    clonePublic: async (input: string) => {
      const url = publicGitUrl(input);
      if (await exists(dir + "/.git")) throw new Error("Clone requires a fresh project.");
      try {
        await git.clone({ fs, dir, url, http: boundedGitHttp(url), depth: 1, singleBranch: true, noTags: true });
        const paths = await git.listFiles({ fs, dir });
        if (paths.length > 500) throw new Error("Repository exceeds the 500-file limit.");
        return await git.currentBranch({ fs, dir, fullname: false });
      } catch (error) {
        const remove = async (path: string): Promise<void> => {
          const stat = await p.stat(path);
          if (!stat.isDirectory()) { await p.unlink(path); return; }
          for (const name of await p.readdir(path)) await remove(path + "/" + name);
          await p.rmdir(path);
        };
        if (await exists(dir)) for (const name of await p.readdir(dir)) await remove(dir + "/" + name);
        try { await p.flush(); } catch (cleanupError) {
          throw new AggregateError([error, cleanupError], "Clone failed and cleanup could not be persisted.");
        }
        throw error;
      }
    },
    fetchPublic: async () => {
      const configured = await git.getConfig({ fs, dir, path: "remote.origin.url" });
      if (typeof configured !== "string") throw new Error("This repository has no public origin.");
      const url = publicGitUrl(configured);
      return git.fetch({ fs, dir, url, remote: "origin", http: boundedGitHttp(url), singleBranch: true, depth: 1, tags: false });
    },
    pullPublic: async (currentProject: SandboxProject) => {
      await sync(currentProject);
      const matrix = await git.statusMatrix({ fs, dir });
      if (matrix.some(([, head, work, stage]) => head !== 1 || work !== 1 || stage !== 1)) throw new Error("Commit or remove working changes before pulling.");
      const configured = await git.getConfig({ fs, dir, path: "remote.origin.url" });
      if (typeof configured !== "string") throw new Error("This repository has no public origin.");
      const url = publicGitUrl(configured);
      const branch = await git.currentBranch({ fs, dir, fullname: false });
      if (!branch) throw new Error("Select a local branch before pulling.");
      await git.fetch({ fs, dir, url, remote: "origin", ref: branch, http: boundedGitHttp(url), singleBranch: true, depth: 1, tags: false });
      await git.merge({ fs, dir, ours: branch, theirs: `refs/remotes/origin/${branch}`, fastForwardOnly: true, abortOnConflict: true });
      await materializeMerge(branch);
    },
    exportRepository: async () => {
      if (!(await exists(dir + "/.git/HEAD"))) throw new Error("Initialize the repository first.");
      const entries: Record<string, Uint8Array> = {};
      let size = 0;
      const collect = async (path: string) => {
        for (const name of await p.readdir(dir + "/.git/" + path)) {
          const relative = path ? path + "/" + name : name;
          if (!/^(HEAD|packed-refs|index|objects(?:\/.*)?|refs(?:\/.*)?|logs(?:\/.*)?)$/.test(relative)) continue;
          const full = dir + "/.git/" + relative;
          const stat = await p.stat(full);
          if (stat.isDirectory()) { await collect(relative); continue; }
          const data = await p.readFile(full);
          const bytes = typeof data === "string" ? strToU8(data) : data;
          size += bytes.length;
          if (size > 10 * 1024 * 1024 || Object.keys(entries).length >= 512) throw new Error("Repository exceeds archive limits.");
          entries[".git/" + relative] = bytes;
        }
      };
      await collect("");
      return zipSync(entries);
    },
    inspectUnreferencedCommits: async () => {
      const reachable = new Set<string>();
      const refs = await git.listRefs({ fs, dir, filepath: "refs" });
      const pending: string[] = [];
      for (const ref of ["HEAD", ...refs.map(ref => "refs/" + ref)]) {
        try { pending.push(await git.resolveRef({ fs, dir, ref })); } catch { /* An unborn or missing ref has no history. */ }
      }
      while (pending.length && reachable.size < 10000) {
        const oid = pending.pop()!;
        if (reachable.has(oid)) continue;
        reachable.add(oid);
        try { pending.push(...(await git.readCommit({ fs, dir, oid })).commit.parent); }
        catch { /* A tag or other non-commit object is not a commit root. */ }
      }
      const found: { oid: string; message: string }[] = [];
      let inspected = 0;
      for (const prefix of await p.readdir(dir + "/.git/objects")) {
        if (!/^[a-f0-9]{2}$/.test(prefix)) continue;
        for (const suffix of await p.readdir(dir + "/.git/objects/" + prefix)) {
          const oid = prefix + suffix;
          if (!/^[a-f0-9]{40}$/.test(oid) || reachable.has(oid)) continue;
          if (++inspected > 5000) return { found, limited: true };
          try { const result = await git.readCommit({ fs, dir, oid }); found.push({ oid, message: result.commit.message }); }
          catch { /* Loose blobs and trees are expected here. */ }
        }
      }
      return { found, limited: pending.length > 0 };
    },
    importRepository: async (file: File) => {
      if (await exists(dir + "/.git")) throw new Error("Import requires a project without an existing Git repository.");
      const entries = await readCodeArchive(file);
      const paths = Object.keys(entries);
      if (!entries[".git/HEAD"] || !paths.some(path => /^\.git\/objects\/(?:[a-f0-9]{2}\/|pack\/)/.test(path))) throw new Error("Archive lacks Git history.");
      if (paths.some(path => !/^\.git\/(?:HEAD|packed-refs|index|objects\/(?:[a-f0-9]{2}\/[a-f0-9]{38}|pack\/pack-[a-f0-9]{40}\.(?:pack|idx))|refs\/(?:heads|tags)\/[a-zA-Z0-9_./-]+|logs\/(?:HEAD|refs\/(?:heads|tags)\/[a-zA-Z0-9_./-]+))$/.test(path))) throw new Error("Archive contains unsupported Git metadata.");
      const head = new TextDecoder().decode(entries[".git/HEAD"]).trim();
      if (!/^ref: refs\/heads\/[a-zA-Z0-9_./-]+$/.test(head) || head.includes("..")) throw new Error("Invalid repository HEAD.");
      // Initialize trusted config locally; never import configuration, hooks or credentials.
      const removeTree = async (path: string): Promise<void> => {
        const stat = await p.stat(path);
        if (!stat.isDirectory()) { await p.unlink(path); return; }
        for (const name of await p.readdir(path)) await removeTree(path + "/" + name);
        await p.rmdir(path);
      };
      try {
        await git.init({ fs, dir, defaultBranch: "main" });
        for (const path of paths) {
          const relative = path.slice(".git/".length);
          const target = dir + "/.git/" + relative;
          await mkdir(target.slice(0, target.lastIndexOf("/")));
          await p.writeFile(target, entries[path]!);
        }
        await git.resolveRef({ fs, dir, ref: "HEAD" });
        await git.checkout({ fs, dir, force: true });
      } catch (error) {
        if (await exists(dir + "/.git")) await removeTree(dir + "/.git");
        try { await p.flush(); } catch (cleanupError) {
          throw new AggregateError([error, cleanupError], "Import failed and cleanup could not be persisted.");
        }
        throw error;
      }
    },
    sync,
    status: () => git.statusMatrix({ fs, dir }),
    hunkPlan,
    applyHunks: async (current: SandboxProject, plan: Awaited<ReturnType<typeof hunkPlan>>, selected: number[]) => {
      const fresh = await hunkPlan(current, plan.path, plan.direction);
      if (fresh.oid !== plan.oid || fresh.before !== plan.before || fresh.after !== plan.after) throw new Error("File or index changed. Review hunks again.");
      const entry = await indexEntry(plan.path);
      if (!entry || entry.oid !== plan.oid) throw new Error("Git index changed. Review hunks again.");
      const content = applyStudioTextHunks(plan.before, plan.after, selected);
      const oid = await git.writeBlob({ fs, dir, blob: new TextEncoder().encode(content) });
      await git.updateIndex({ fs, dir, filepath: plan.path, oid, mode: entry.mode });
    },
    stage: async (paths: string[]) => {
      for (const name of paths) {
        const filepath = safePath(name);
        if (await exists(dir + "/" + filepath)) await git.add({ fs, dir, filepath });
        else await git.remove({ fs, dir, filepath });
      }
    },
    unstage: async (paths: string[]) => { for (const name of paths) await git.resetIndex({ fs, dir, filepath: safePath(name) }); },
    commit: (message: string, author: { name: string; email: string }) => {
      if (!message.trim() || !author.name.trim() || !author.email.includes("@")) throw new Error("Commit message and author identity are required.");
      return git.commit({ fs, dir, message, author });
    },
    log: () => git.log({ fs, dir }),
    fileHistory: (name: string) => git.log({ fs, dir, filepath: safePath(name), depth: 50, follow: true }),
    fileAtCommit: async (name: string, oid: string) => {
      if (!/^[a-f0-9]{40}$/.test(oid)) throw new Error("Invalid commit identifier.");
      return (await git.readBlob({ fs, dir, oid, filepath: safePath(name) })).blob;
    },
    headEntries: async (): Promise<{ path: string; oid: string }[]> => {
      const oid = await git.resolveRef({ fs, dir, ref: "HEAD" });
      const entries = await git.walk({ fs, dir, trees: [git.TREE({ ref: oid })], map: async (path, [entry]) => {
        if (!entry || path === "." || await entry.type() !== "blob") return undefined;
        return { path: safePath(path), oid: await entry.oid() };
      } });
      return entries.filter((entry: { path: string; oid: string } | undefined): entry is { path: string; oid: string } => !!entry);
    },
    hashContent: async (content: Uint8Array) => (await git.hashBlob({ object: content })).oid,
    headFile: async (name: string): Promise<Uint8Array | null> => {
      const filepath = safePath(name);
      let oid: string;
      try { oid = await git.resolveRef({ fs, dir, ref: "HEAD" }); }
      catch (error) {
        if (error && typeof error === "object" && "code" in error && error.code === "NotFoundError") return null;
        throw error;
      }
      const tracked = await git.listFiles({ fs, dir, ref: oid });
      if (!tracked.includes(filepath)) return null;
      return (await git.readBlob({ fs, dir, oid, filepath })).blob;
    },
    branch: (ref: string) => git.branch({ fs, dir, ref }),
    deleteBranch: async (ref: string) => {
      const current = await git.currentBranch({ fs, dir, fullname: false });
      if (!ref || ref === current) throw new Error("Cannot delete the current branch.");
      const oid = await git.resolveRef({ fs, dir, ref });
      const head = await git.resolveRef({ fs, dir, ref: "HEAD" });
      if (!await git.isDescendent({ fs, dir, oid: head, ancestor: oid })) throw new Error("Branch is not merged into HEAD.");
      await git.deleteBranch({ fs, dir, ref });
    },
    checkout: (ref: string) => git.checkout({ fs, dir, ref }),
    mergeFastForward: async (theirs: string) => {
      const ours = await git.currentBranch({ fs, dir, fullname: false });
      if (!ours || !theirs || ours === theirs) throw new Error("Select a different local branch.");
      const matrix = await git.statusMatrix({ fs, dir });
      if (matrix.some(([, head, work, stage]) => head !== 1 || work !== 1 || stage !== 1)) {
        throw new Error("Commit or remove working changes before merging.");
      }
      const result = await git.merge({ fs, dir, ours, theirs, fastForwardOnly: true, abortOnConflict: true });
      // Merge advances the ref; refresh the index and worktree from that ref.
      await materializeMerge(ours);
      return result;
    },
    mergeBranch: async (theirs: string, author: { name: string; email: string }) => {
      const ours = await git.currentBranch({ fs, dir, fullname: false });
      if (!ours || !theirs || ours === theirs) throw new Error("Select a different local branch.");
      if (!author.name.trim() || !author.email.includes("@")) throw new Error("Merge author identity is required.");
      const matrix = await git.statusMatrix({ fs, dir });
      if (matrix.some(([, head, work, stage]) => head !== 1 || work !== 1 || stage !== 1)) {
        throw new Error("Commit or remove working changes before merging.");
      }
      const result = await git.merge({ fs, dir, ours, theirs, abortOnConflict: true, author,
        message: `Merge ${theirs} into ${ours}` });
      await materializeMerge(ours);
      return result;
    },
    planMerge: async (theirs: string): Promise<StudioMergePlan> => {
      const ours = await git.currentBranch({ fs, dir, fullname: false });
      if (!ours || !theirs || ours === theirs) throw new Error("Select a different local branch.");
      const matrix = await git.statusMatrix({ fs, dir });
      if (matrix.some(([, head, work, stage]) => head !== 1 || work !== 1 || stage !== 1)) throw new Error("Commit or remove working changes before merging.");
      const oursOid = await git.resolveRef({ fs, dir, ref: ours });
      const theirsOid = await git.resolveRef({ fs, dir, ref: theirs });
      const conflicts: StudioMergeConflict[] = [];
      const resolvePath = await mergePaths(ours, theirs);
      // The library's built-in driver handles clean text merges; use a dry run to
      // collect conflicts without changing the index, worktree or branch.
      try {
        await git.merge({ fs, dir, ours, theirs, dryRun: true, abortOnConflict: true,
          author: { name: "Merge preview", email: "preview@localhost" },
          mergeDriver: ({ path, contents }) => {
            if (!isStudioTextFile(path)) throw new Error("Binary merge conflicts require manual external resolution: " + path);
            conflicts.push({ path: resolvePath(path), base: contents[0] ?? "", ours: contents[1] ?? "", theirs: contents[2] ?? "" });
            return { cleanMerge: false, mergedText: contents[1] ?? "" };
          },
        });
      } catch (error) {
        const data = (error as { data?: { deleteByUs?: string[]; deleteByTheirs?: string[] } })?.data;
        if (!conflicts.length || !(error instanceof Error) || error.name !== "MergeConflictError" || data?.deleteByUs?.length || data?.deleteByTheirs?.length) throw error;
      }
      return { ours, theirs, oursOid, theirsOid, conflicts };
    },
    resolveMerge: async (plan: StudioMergePlan, resolutions: StudioMergeResolution[], author: { name: string; email: string }) => {
      if (!author.name.trim() || !author.email.includes("@")) throw new Error("Merge author identity is required.");
      if (await git.currentBranch({ fs, dir, fullname: false }) !== plan.ours ||
        await git.resolveRef({ fs, dir, ref: plan.ours }) !== plan.oursOid || await git.resolveRef({ fs, dir, ref: plan.theirs }) !== plan.theirsOid) throw new Error("Branches changed. Preview the merge again.");
      const matrix = await git.statusMatrix({ fs, dir });
      if (matrix.some(([, head, work, stage]) => head !== 1 || work !== 1 || stage !== 1)) throw new Error("Commit or remove working changes before merging.");
      const choices = new Map(resolutions.map(item => [safePath(item.path), item.content]));
      if (!plan.conflicts.length || choices.size !== plan.conflicts.length || plan.conflicts.some(item => !choices.has(item.path))) throw new Error("Resolve every conflict before merging.");
      if ([...choices.values()].some(content => /^<<<<<<<(?: |$)|^>>>>>>>(?: |$)/m.test(content))) throw new Error("Remove conflict markers before committing the merge.");
      const resolvePath = await mergePaths(plan.ours, plan.theirs);
      const result = await git.merge({ fs, dir, ours: plan.ours, theirs: plan.theirs, abortOnConflict: true, author,
        message: `Merge ${plan.theirs} into ${plan.ours}`,
        mergeDriver: ({ path }) => {
          const content = choices.get(resolvePath(path));
          if (content === undefined) throw new Error("Unexpected merge conflict: " + path);
          return { cleanMerge: true, mergedText: content };
        },
      });
      await materializeMerge(plan.ours);
      return result;
    },
    branches: () => git.listBranches({ fs, dir }),
    currentBranch: () => git.currentBranch({ fs, dir, fullname: false }),
    readWorkingTree: async (base: SandboxProject): Promise<SandboxProject> => {
      const paths = await git.listFiles({ fs, dir });
      let rehydrated = false;
      const files = await Promise.all(paths.map(async name => {
        const path = dir + "/" + safePath(name);
        let bytes: Uint8Array | string;
        try {
          bytes = await p.readFile(path);
        } catch (error) {
          if (await exists(path)) throw error;
          // A fast-forward can advance Git's index/ref before LightningFS has
          // materialized a newly tracked path. Rehydrate only missing files
          // from the committed HEAD; never overwrite an existing worktree edit.
          const head = await git.resolveRef({ fs, dir, ref: "HEAD" });
          const { blob } = await git.readBlob({ fs, dir, oid: head, filepath: name });
          await mkdir(path.slice(0, path.lastIndexOf("/")));
          await p.writeFile(path, blob);
          rehydrated = true;
          bytes = blob;
        }
        const old = base.files.find(file => file.name === name);
        const binary = !isStudioTextFile(name);
        let content: string;
        if (binary) {
          const data = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
          content = studioBytesToDataUrl(data, studioMimeType(name));
        } else content = typeof bytes === "string" ? bytes : new TextDecoder().decode(bytes);
        const lang = /\.html?$/i.test(name) ? "html" as const : /\.css$/i.test(name) ? "css" as const : "js" as const;
        return { id: old?.id ?? crypto.randomUUID(), name, lang, content };
      }));
      if (rehydrated) await p.flush();
      if (!files.length) throw new Error("The branch has no tracked project files.");
      return { ...base, files, entryFile: files.some(file => file.name === base.entryFile) ? base.entryFile : undefined,
        folders: [...new Set(files.flatMap(file => file.name.split("/").slice(0, -1).map((_, i, parts) => parts.slice(0, i + 1).join("/"))))] };
    },
  };
  // Only mutating repository operations need this boundary. Keep read-only
  // inspection fast, and never turn a failed persistence into success.
  return {
    ...repository,
    sync: durable(repository.sync),
    cloneGitHub: durable(repository.cloneGitHub),
    fetchGitHub: durable(repository.fetchGitHub),
    pullGitHub: durable(repository.pullGitHub),
    connectEmptyGitHub: durable(repository.connectEmptyGitHub),
    pushGitHub: durable(repository.pushGitHub),
    clonePublic: durable(repository.clonePublic),
    fetchPublic: durable(repository.fetchPublic),
    pullPublic: durable(repository.pullPublic),
    importRepository: durable(repository.importRepository),
    applyHunks: durable(repository.applyHunks),
    stage: durable(repository.stage),
    unstage: durable(repository.unstage),
    commit: durable(repository.commit),
    branch: durable(repository.branch),
    deleteBranch: durable(repository.deleteBranch),
    checkout: durable(repository.checkout),
    mergeFastForward: durable(repository.mergeFastForward),
    mergeBranch: durable(repository.mergeBranch),
    resolveMerge: durable(repository.resolveMerge),
  };
}

type StudioGit = Awaited<ReturnType<typeof createStudioGit>>;

/** Each operation reads the latest committed revision and publishes its changes
 * only after the storage transaction completes. The handle contains no cache. */
export async function studioGitStorageRevision(projectId: string): Promise<number> {
  let revision = 0;
  await withDurableStudioGit(projectId, async () => undefined, "revision", { readOnly: true, observed: value => { revision = value; } });
  return revision;
}

export async function openStudioGit(project: SandboxProject, expectedRevision?: number): Promise<StudioGit> {
  let observed: number | undefined = expectedRevision;
  const reads = new Set(["isRepository", "remoteBranch", "remoteStatus", "hunkPlan", "status", "log", "fileHistory",
    "fileAtCommit", "headEntries", "hashContent", "headFile", "branches", "currentBranch", "planMerge", "inspectUnreferencedCommits", "exportRepository"]);
  return new Proxy({} as StudioGit, {
    get(_target, property) {
      if (typeof property !== "string" || property === "then") return undefined;
      return (...args: unknown[]) => withDurableStudioGit(project.id, async view => {
        const api = await createStudioGit(project, view as unknown as InstanceType<typeof LightningFS>);
        const method = Reflect.get(api, property);
        if (typeof method !== "function") throw new Error("Unknown Git operation.");
        return method(...args);
      }, property, { expected: observed, readOnly: reads.has(property), observed: revision => {
        if (observed === undefined || property === "status" || !reads.has(property)) observed = revision;
      } });
    },
  });
}
