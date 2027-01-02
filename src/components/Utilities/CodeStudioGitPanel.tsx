"use client";
import { useEffect, useRef, useState } from "react";
import { RuniumSelect } from "./RuniumSelect";
import { GithubMark } from "./GithubMark";
import { studioConfirm } from "./RuniumDialog";
import type { SandboxProject } from "./codePlaygroundHelpers";
import type { openStudioGit, StudioMergePlan } from "../../runtime/codeStudioGit";
import { StudioDiffViewer } from "./StudioDiffViewer";
import { studioGitChangeState } from "../../runtime/studioGitStatus";
import { compareStudioText } from "../../runtime/codeStudioDiff";
import { githubOriginLink, githubClient, validPublicationBranch, type ScopedPublication } from "../../runtime/codeStudioGitHub";
import { useGitHubConnection } from "../../runtime/githubConnection";


export function CodeStudioGitPanel({ project, getProject, onPersistProject, onCheckout, onClone, onAskVibe }: { project: SandboxProject; getProject: () => SandboxProject; onPersistProject: () => Promise<boolean>; onCheckout: (project: SandboxProject) => Promise<void>; onClone: (project: SandboxProject) => Promise<void>; onAskVibe?: (path: string, before: string, after: string) => void }) {
  const [repo, setRepo] = useState<Awaited<ReturnType<typeof openStudioGit>> | null>(null);
  const [rows, setRows] = useState<[string, number, number, number][]>([]);
  const [currentBranch, setCurrentBranch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [branch, setBranch] = useState("");
  const [checkoutBranch, setCheckoutBranch] = useState("");
  const [branches, setBranches] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [diff, setDiff] = useState<{ path: string; before: string; after: string } | null>(null);
  const [hunkReview, setHunkReview] = useState<Awaited<ReturnType<NonNullable<typeof repo>["hunkPlan"]>> | null>(null);
  const [hunks, setHunks] = useState<number[]>([]);
  const [fileHistory, setFileHistory] = useState<{ path: string; commits: { oid: string; message: string }[] } | null>(null);
  const [mergePlan, setMergePlan] = useState<StudioMergePlan | null>(null);
  const [resolutions, setResolutions] = useState<Record<string, string>>({});
  const [scopedPlan, setScopedPlan] = useState<ScopedPublication | null>(null);
  const [scopedBranch, setScopedBranch] = useState("");
  const [published, setPublished] = useState<{ branch: string; sha: string } | null>(null);
  const [remoteUrl, setRemoteUrl] = useState("");
  const [ghRepo, setGhRepo] = useState("");
  const [ghToken, setGhToken] = useState("");
  const githubAccount = useGitHubConnection();
  const [ghBranches, setGhBranches] = useState<string[]>([]);
  const [ghBranch, setGhBranch] = useState("");
  const [remoteStatus, setRemoteStatus] = useState<Awaited<ReturnType<NonNullable<typeof repo>["remoteStatus"]>> | null>(null);
  const [controller, setController] = useState<AbortController | null>(null);
  const [fullHistory, setFullHistory] = useState(false);
  const [storage, setStorage] = useState<StorageEstimate | null>(null);
  const connectionRef = useRef<HTMLDetailsElement>(null);
  const tokenRef = useRef<HTMLInputElement>(null);
  const origin = githubOriginLink(remoteStatus?.url ?? "");
  const github = async () => (await import("../../runtime/codeStudioGitHub")).githubClient(ghToken);
  useEffect(() => {
    const progress = (event: Event) => {
      const detail = (event as CustomEvent<{ projectId: string; operation: string; phase: string }>).detail;
      if (detail.projectId !== project.id || detail.operation !== "commit") return;
      if (detail.phase === "persisting") setNotice("Saving commit…");
    };
    window.addEventListener("runium:git-operation", progress);
    return () => window.removeEventListener("runium:git-operation", progress);
  }, [project.id]);
  useEffect(() => {
    let live = true;
    void import("../../runtime/codeStudioGit").then(({ openStudioGit }) => openStudioGit(project)).then(async current => {
      if (!await current.isRepository()) return;
      const [status, refs] = await Promise.all([current.status(), current.branches()]);
      const branch = await current.currentBranch();
      if (live) { setRepo(current); setRows(status); setBranches(refs); setCurrentBranch(branch ?? ""); }
      const remote = await current.remoteStatus().catch(() => null);
      if (live) setRemoteStatus(remote);
    }).catch(() => undefined);
    return () => { live = false; };
  }, [project.id]);
  const action = async (fn: () => Promise<void>, saveProject = true) => {
    setBusy(true); setNotice("");
    try {
      if (saveProject && !await onPersistProject()) throw new Error("Project storage could not be saved. Resolve the storage error or export a backup before retrying.");
      await fn();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Git operation failed."); }
    finally { setBusy(false); }
  };
  const refresh = async (current: NonNullable<typeof repo>) => {
    await current.sync(getProject()); setRows(await current.status()); setBranches(await current.branches()); setCurrentBranch((await current.currentBranch()) ?? ""); setRemoteStatus(await current.remoteStatus()); setSelected([]);
  };
  const fetchOrigin = () => void action(async () => {
    if (!repo) return;
    await repo.fetchGitHub(ghToken || githubAccount?.token || ""); setRemoteStatus(await repo.remoteStatus()); setNotice("Fetched origin.");
  });
  const pullOrigin = () => void action(async () => {
    if (!repo || !await studioConfirm("Fetch and fast-forward? Commit local changes first.", "Pull changes")) return;
    await repo.fetchGitHub(ghToken || githubAccount?.token || ""); await repo.pullGitHub(getProject());
    await onCheckout(await repo.readWorkingTree(getProject()));
    setRows(await repo.status()); setRemoteStatus(await repo.remoteStatus()); setNotice("Pulled origin.");
  });
  const pushOrigin = () => {
    if (!ghToken && !githubAccount) {
      if (connectionRef.current) connectionRef.current.open = true;
      tokenRef.current?.focus(); setNotice("Enter a GitHub token to push commits."); return;
    }
    void action(async () => {
      if (!repo || !await studioConfirm("Push committed changes to origin?", "Push commits")) return;
      const sha = await repo.pushGitHub(ghToken || githubAccount!.token); setRemoteStatus(await repo.remoteStatus()); setNotice("Verified remote commit " + sha);
    });
  };
  if (project.sourceScope) return <section className="cp-dock-panel cp-git-panel" aria-label="Scoped source control">
    <header><strong>Scoped source control</strong></header>
    <p>{project.sourceScope.repository} · {project.sourceScope.branch} · {project.sourceScope.sha.slice(0, 8)}</p>
    <p>This snapshot has no local Git history. Review scoped changes before creating a new GitHub branch. Files outside the selected paths are excluded.</p>
    {!!project.sourceScope.dependencyPaths?.length && <p>{project.sourceScope.dependencyPaths.length} dependency files were loaded for context and are excluded from publication.</p>}
    <label>GitHub write token <input type="password" autoComplete="off" value={ghToken} onChange={e => setGhToken(e.target.value)} /></label>
    <button disabled={busy} onClick={() => void action(async () => {
      const client = githubClient(ghToken || githubAccount?.token || "");
      setScopedPlan(await client.planScopedPublication(getProject())); setPublished(null);
    })}>Review scoped changes</button>
    {scopedPlan && <section aria-label="Review scoped changes">
      {scopedPlan.changes.length ? scopedPlan.changes.map(change => <details key={change.path}>
        <summary>{change.kind} · {change.path}</summary>
        {change.content !== undefined && !change.content.startsWith("data:") && <pre>{change.content.slice(0, 20000)}</pre>}
      </details>) : <p>No changes in the selected paths.</p>}
      <label>New branch <input value={scopedBranch} onChange={e => setScopedBranch(e.target.value)} placeholder="fix/my-change" /></label>
      <label>Commit message <input value={message} onChange={e => setMessage(e.target.value)} /></label>
      <button disabled={busy || !scopedPlan.changes.length || !validPublicationBranch(scopedBranch) || !message.trim() || !!published}
        onClick={() => void action(async () => {
          if (!await studioConfirm("Create a new branch in " + scopedPlan.repository + " with these reviewed changes?", "Publish scoped branch")) return;
          const result = await githubClient(ghToken || githubAccount?.token || "").publishScopedBranch(getProject(), scopedPlan, scopedBranch, message);
          setPublished(result); setNotice("Created branch " + result.branch + " at " + result.sha);
        })}>Publish new branch</button>
      {published && <button disabled={busy} onClick={() => void action(async () => {
        if (!await studioConfirm("Open a pull request from " + published.branch + " to " + scopedPlan.base + "?", "Create pull request")) return;
        const result = await githubClient(ghToken || githubAccount?.token || "").createScopedPullRequest(scopedPlan.repository, scopedPlan.base, published.branch, message);
        setNotice("Pull request created: " + result.html_url);
      })}>Create pull request</button>}
    </section>}
    {notice && <p role="status">{notice}</p>}
  </section>;
  return <section className="cp-dock-panel cp-git-panel" aria-label="Local Git">
    <header><strong>Source Control</strong><button className="cp-icon-button" type="button" title="Refresh working tree" aria-label="Refresh working tree" disabled={busy} onClick={() => void action(async () => {
      const current = repo ?? await (await import("../../runtime/codeStudioGit")).openStudioGit(project);
      await refresh(current); setRepo(current);
    })}>↻</button><details className="cp-git-overflow"><summary aria-label="More source control actions">•••</summary><div><button type="button" onClick={() => void action(async () => { setStorage(await navigator.storage.estimate()); }, false)}>Check browser storage</button><button type="button" disabled={!repo || busy} onClick={() => void action(async () => { if (!repo) return; const bytes = await repo.exportRepository(); const url = URL.createObjectURL(new Blob([bytes], { type: "application/zip" })); const anchor = document.createElement("a"); anchor.href = url; anchor.download = "code-studio-git.zip"; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }, false)}>Export local Git archive</button></div></details></header>
    {repo && <p className="cp-git-branch">⌘ <strong>{currentBranch || "detached HEAD"}</strong> · {rows.filter(([, head, work]) => head !== work).length} changes</p>}
    {repo && origin && <section className="cp-git-origin" aria-label="GitHub repository">
      <strong><GithubMark size={16} /> {origin.name}</strong>
      {githubAccount && <small>GitHub account · {githubAccount.login}. Push requires write access.</small>}
      <small>{remoteStatus?.remote ? `Cached: ${remoteStatus.ahead ?? "?"} ahead · ${remoteStatus.behind ?? "?"} behind` : "Remote status unknown"} · Fetch to refresh</small>
      <div><button disabled={busy} onClick={fetchOrigin}>Fetch</button><button disabled={busy} onClick={pullOrigin}>Pull</button><button disabled={busy} onClick={pushOrigin}>Push</button></div>
      <a href={origin.url} target="_blank" rel="noreferrer">Open on GitHub ↗</a>
    </section>}
    {repo && <section className="cp-git-commit" aria-label="Commit changes">
      <label>Commit message <input value={message} onChange={e => setMessage(e.target.value)} placeholder="Commit message" /></label>
      <details className="cp-git-identity"><summary>Commit identity</summary>
        <label>Author <input value={name} onChange={e => setName(e.target.value)} /></label>
        <label>Email <input type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
      </details>
      <button className="cp-btn" disabled={busy || !message || !name || !email} onClick={() => void action(async () => {
        setNotice("Committing…");
        const oid = await repo.commit(message, { name, email }); setNotice("Committed " + oid + " · saved locally."); setMessage(""); setRows(await repo.status()); setRemoteStatus(await repo.remoteStatus());
      })}>✓ Commit</button>
    </section>}
    {storage && <p>Origin storage: {((storage.usage ?? 0) / 1048576).toFixed(1)} MiB / {((storage.quota ?? 0) / 1048576).toFixed(1)} MiB</p>}
    <details ref={connectionRef} className="cp-git-connection"><summary>GitHub connection and clone</summary>
      <p>Use a fine-grained token with Contents read/write for private repositories and pushes. Tokens stay in memory.</p>
      <label>GitHub repository <input value={ghRepo} onChange={e => setGhRepo(e.target.value)} placeholder="owner/repository" /></label>
      <label>GitHub token <input ref={tokenRef} type="password" autoComplete="off" value={ghToken} onChange={e => setGhToken(e.target.value)} /></label>
      <button disabled={busy || !ghRepo.trim()} onClick={() => void action(async () => {
        const result = await (await github()).branches(ghRepo);
        setGhBranches(result.branches); setGhBranch(result.defaultBranch);
      })}>Connect GitHub</button>
      <label>GitHub branch <RuniumSelect value={ghBranch} onChange={e => setGhBranch(e.target.value)}>
        <option value="">Select branch</option>{ghBranches.map(b => <option key={b}>{b}</option>)}
      </RuniumSelect></label>
      <label><input type="checkbox" checked={fullHistory} onChange={e => setFullHistory(e.target.checked)} /> Full history, branches and tags</label>
      <button disabled={busy || !ghBranch} onClick={() => void action(async () => {
        const copy = { ...structuredClone(getProject()), id: crypto.randomUUID(), name: ghRepo, files: [], folders: [], github: undefined };
        const current = await (await import("../../runtime/codeStudioGit")).openStudioGit(copy);
        const cancel = new AbortController(); setController(cancel);
        try {
          await current.cloneGitHub(ghRepo, ghBranch, ghToken, cancel.signal, fullHistory);
          await onClone(await current.readWorkingTree(copy));
          setNotice("Git repository cloned with history.");
        } finally { setController(null); }
      })}>Clone GitHub repository</button>
      {controller && <button onClick={() => controller.abort()}>Cancel clone</button>}
      {repo && <>
        <button disabled={busy} onClick={() => void action(async () => {
          const status = await repo.remoteStatus(); setRemoteStatus(status);
          setNotice(status.url ? status.url : "No GitHub origin. Legacy source imports must be cloned into a new project.");
        })}>Inspect origin</button>
        {Boolean(remoteStatus?.url) && remoteStatus && <p>{remoteStatus.branch} · {remoteStatus.url} · ahead {remoteStatus.ahead ?? "unknown"} · behind {remoteStatus.behind ?? "unknown"}</p>}
        {!origin && <><button disabled={busy} onClick={fetchOrigin}>Fetch GitHub</button>
        <button disabled={busy} onClick={pullOrigin}>Pull GitHub</button></>}
        <button disabled={busy} onClick={() => void action(async () => {
          await repo.sync(getProject());
          const plan = await repo.planMerge(await repo.remoteBranch());
          setMergePlan(plan); setResolutions({});
          setNotice(plan.conflicts.length ? "Resolve each conflict below, then commit the merge." : "No conflicts detected. Merge the fetched origin.");
        })}>Preview fetched origin merge</button>
        <button disabled={busy || !name.trim() || !email.includes("@")} onClick={() => void action(async () => {
          if (!await studioConfirm("Merge fetched origin into the current branch?", "Merge origin")) return;
          await repo.sync(getProject());
          await repo.mergeBranch(await repo.remoteBranch(), { name, email });
          await onCheckout(await repo.readWorkingTree(getProject()));
          setRows(await repo.status()); setRemoteStatus(await repo.remoteStatus()); setMergePlan(null);
          setNotice("Origin merged.");
        })}>Merge fetched origin</button>
        {!origin && <button disabled={busy || !ghToken} onClick={pushOrigin}>Push GitHub commits</button>}
      </>}
    </details>
    {repo && !remoteStatus?.url && <section aria-label="Connect empty GitHub repository" className="cp-git-connection">
      <strong>Connect an empty GitHub repository</strong>
      <p>Connect an existing empty repository to this local history. Pushing remains a separate action.</p>
      <label>Repository <input value={ghRepo} onChange={e => setGhRepo(e.target.value)} placeholder="owner/repository" /></label>
      <label>Write token <input type="password" autoComplete="off" value={ghToken} onChange={e => setGhToken(e.target.value)} /></label>
      <button disabled={busy || !ghRepo.trim() || !ghToken} onClick={() => void action(async () => {
        const repository = (await import("../../runtime/codeStudioGitHub")).githubRepository(ghRepo);
        const { visibility } = await (await github()).verifyEmptyWritable(repository);
        if (!await studioConfirm("Connect local Git history to " + repository + " (" + visibility + ")? Protected files will be checked before connecting. Push separately when ready.", "Connect repository")) return;
        await repo.connectEmptyGitHub(ghRepo, ghToken);
        setRemoteStatus(await repo.remoteStatus()); setNotice("Repository connected. Review and push when ready.");
      })}>Connect empty repository</button>
    </section>}
    {!origin && <p>Browser-local repository. Refresh copies the current editor files into Git; commits never push to a remote.</p>}
    <details><summary>Clone public repository</summary>
      <p>Direct HTTPS and browser CORS are required. Creates a separate project; private repositories and proxies are unsupported.</p>
      <label>Public repository URL <input type="url" value={remoteUrl} onChange={event => setRemoteUrl(event.target.value)} placeholder="https://host/owner/repo.git" /></label>
      <button disabled={busy || !remoteUrl.trim()} onClick={() => void action(async () => {
        if (!await studioConfirm("Download this public repository into a new local project?", "Clone repository")) return;
        const copy = { ...structuredClone(getProject()), id: crypto.randomUUID(), name: "Cloned repository", files: [], folders: [], entryFile: undefined };
        const current = await (await import("../../runtime/codeStudioGit")).openStudioGit(copy);
        await current.clonePublic(remoteUrl.trim());
        await onClone(await current.readWorkingTree(copy));
      })}>Clone into new project</button>
    </details>
    {!repo && <label>Import local Git archive <input type="file" accept=".zip,application/zip" disabled={busy} onChange={async event => {
      const file = event.target.files?.[0]; event.target.value = "";
      if (!file || !await studioConfirm("Import repository history and replace editor files? A snapshot will be saved first.", "Import repository")) return;
      void action(async () => {
        const current = await (await import("../../runtime/codeStudioGit")).openStudioGit(project);
        await current.importRepository(file);
        await onCheckout(await current.readWorkingTree(project));
        setRows(await current.status()); setBranches(await current.branches()); setRepo(current);
        setNotice("Repository imported without remote configuration.");
      });
    }} /></label>}
    <button className="cp-btn" disabled={busy} onClick={() => void action(async () => {
      const current = repo ?? await (await import("../../runtime/codeStudioGit")).openStudioGit(project);
      await refresh(current); setRepo(current);
    })}>{repo ? "Refresh working tree" : "Initialize local repository"}</button>
    {repo && <>
      <button disabled={busy} onClick={() => void action(async () => {
        const result = await repo.inspectUnreferencedCommits();
        setNotice(result.found.length
          ? "Unreferenced loose commits (export the archive to preserve them):\n" + result.found.map(item => item.oid + " " + item.message).join("\n") + (result.limited ? "\nInspection limit reached." : "")
          : "No unreferenced loose commits found." + (result.limited ? " Inspection limit reached." : ""));
      }, false)}>Inspect unreferenced commits</button>
      {!origin && <><button disabled={busy} onClick={() => void action(async () => {
        if (!await studioConfirm("Fetch updates from this repository's public origin?", "Fetch updates")) return;
        await repo.fetchPublic(); setNotice("Public origin fetched.");
      })}>Fetch public origin</button>
      <button disabled={busy} onClick={() => void action(async () => {
        if (!await studioConfirm("Pull public origin using fast-forward only? Commit local changes first.", "Pull origin")) return;
        await repo.pullPublic(getProject());
        await onCheckout(await repo.readWorkingTree(getProject()));
        setRows(await repo.status()); setNotice("Public origin pulled.");
      })}>Pull public origin</button></>}
      <div className="cp-git-file-list" aria-label="Changed files">
        {rows.filter(([, head, work, stage]) => head !== work || head !== stage).map(([path, head, work, stage]) => {
          const state = studioGitChangeState(head, work, stage);
          return <label key={path}><input type="checkbox" disabled={busy} checked={selected.includes(path)} onChange={() => setSelected(old => old.includes(path) ? old.filter(p => p !== path) : [...old, path])} />
            <span title={path}>{path}</span><small>{state.label}</small></label>;
        })}
        {!rows.some(([, head, work, stage]) => head !== work || head !== stage) && <p>No changes in the working tree.</p>}
      </div>
      {rows.some(([, head, work, stage]) => head === work && head === stage) && <details>
        <summary>Unchanged files ({rows.filter(([, head, work, stage]) => head === work && head === stage).length})</summary>
        <div className="cp-git-file-list">{rows.filter(([, head, work, stage]) => head === work && head === stage).map(([path]) =>
          <label key={path}><input type="checkbox" disabled={busy} checked={selected.includes(path)} onChange={() => setSelected(old => old.includes(path) ? old.filter(p => p !== path) : [...old, path])} /><span title={path}>{path}</span></label>)}</div>
      </details>}
      <button disabled={busy || selected.length !== 1} onClick={() => void action(async () => {
        const path = selected[0]!;
        const bytes = await repo.headFile(path);
        const current = project.files.find(file => file.name === path);
        if (current?.content.startsWith("data:")) throw new Error("Binary files cannot be displayed as text diffs.");
        setDiff({ path, before: bytes ? new TextDecoder().decode(bytes) : "", after: current?.content ?? "" });
      })}>Compare selected to HEAD</button>
      {diff && <details open><summary>Diff: {diff.path}</summary>
        {onAskVibe && <button type="button" onClick={() => onAskVibe(diff.path, diff.before, diff.after)}>Ask Vibe Code about this diff</button>}
        <StudioDiffViewer {...diff} /></details>}
      <div className="cp-toolbar-group">
        <button disabled={busy || selected.length !== 1} onClick={() => void action(async () => {
          const path = selected[0]!;
          const commits = await repo.fileHistory(path);
          setFileHistory({ path, commits: commits.map(commit => ({ oid: commit.oid, message: commit.commit.message })) });
        })}>File history</button>
        {(["stage", "unstage"] as const).map(direction => <button key={direction} disabled={busy || selected.length !== 1} onClick={() => void action(async () => {
          const plan = await repo.hunkPlan(getProject(), selected[0]!, direction);
          setHunkReview(plan); setHunks([]);
        })}>Review {direction === "stage" ? "unstaged" : "staged"} hunks</button>)}
      </div>
      {fileHistory && <section aria-label="File commit history"><strong>{fileHistory.path}</strong>
        {!fileHistory.commits.length && <p>No commits found.</p>}
        {fileHistory.commits.map(commit => <button key={commit.oid} disabled={busy} onClick={() => void action(async () => {
          const bytes = await repo.fileAtCommit(fileHistory.path, commit.oid);
          const current = getProject().files.find(file => file.name === fileHistory.path);
          if (current?.content.startsWith("data:")) throw new Error("Binary files cannot be displayed as text.");
          setDiff({ path: fileHistory.path, before: new TextDecoder("utf-8", { fatal: true }).decode(bytes), after: current?.content ?? "" });
        })}>{commit.oid.slice(0, 8)} · {commit.message.trim().split("\n")[0]}</button>)}
        <button onClick={() => setFileHistory(null)}>Close file history</button>
      </section>}
      {hunkReview && <section aria-label="Git hunk review">
        <strong>{hunkReview.direction} · {hunkReview.path}</strong>
        {!hunkReview.hunks.length && <p>No changes in this direction.</p>}
        {hunkReview.hunks.map((hunk, index) => <label key={index}>
          <input type="checkbox" checked={hunks.includes(index)} onChange={() => setHunks(old => old.includes(index) ? old.filter(i => i !== index) : [...old, index])}/>
          Change at line {hunk.start + 1}
          <pre>{[...hunk.removed.map(line => "- " + line), ...hunk.added.map(line => "+ " + line)].join("\n")}</pre>
        </label>)}
        <button disabled={busy || !hunks.length} onClick={() => void action(async () => {
          await repo.applyHunks(getProject(), hunkReview, hunks);
          setRows(await repo.status()); setHunkReview(null); setHunks([]);
          setNotice("Updated selected hunks in the Git index.");
        })}>Apply selected hunks</button>
        <button onClick={() => setHunkReview(null)}>Cancel hunk review</button>
      </section>}
      <button disabled={busy || selected.length !== 1} onClick={() => void action(async () => {
        const path = selected[0]!;
        const bytes = await repo.headFile(path);
        if (!bytes) throw new Error("File is not present in HEAD.");
        const file = project.files.find(item => item.name === path);
        if (!file || file.content.startsWith("data:")) throw new Error("Restore currently supports existing text files only.");
        if (!await studioConfirm("Restore " + path + " from HEAD? A project snapshot will be saved first.", "Restore file")) return;
        await onCheckout({ ...project, files: project.files.map(item => item.name === path ? { ...item, content: new TextDecoder().decode(bytes) } : item) });
        setDiff(null); setNotice("Restored " + path + " in the editor.");
      })}>Restore selected from HEAD</button>
      <button disabled={busy || !selected.length} onClick={() => void action(async () => { await repo.stage(selected); setRows(await repo.status()); setSelected([]); })}>Stage selected</button>
      <button disabled={busy || !selected.length} onClick={() => void action(async () => { await repo.unstage(selected); setRows(await repo.status()); setSelected([]); })}>Unstage selected</button>
      <button disabled={busy} onClick={() => void action(async () => {
        const commits = await repo.log(); setNotice(commits.map(item => item.oid.slice(0, 8) + " " + item.commit.message).join("\n"));
      })}>Show history</button>
      <label>New branch <input value={branch} onChange={e => setBranch(e.target.value)} /></label>
      <button disabled={busy || !branch.trim()} onClick={() => void action(async () => {
        await repo.branch(branch.trim()); setBranches(await repo.branches()); setNotice("Branch created."); setBranch("");
      })}>Create branch</button>
      <label>Checkout branch <RuniumSelect aria-label="Checkout branch" value={checkoutBranch} onChange={e => setCheckoutBranch(e.target.value)}>
        <option value="">Select branch</option>{branches.map(ref => <option key={ref} value={ref}>{ref}</option>)}
      </RuniumSelect></label>
      <button disabled={busy || !checkoutBranch} onClick={() => void action(async () => {
        if (!await studioConfirm("Delete this merged local branch?", "Delete branch")) return;
        await repo.deleteBranch(checkoutBranch);
        setBranches(await repo.branches()); setCheckoutBranch(""); setNotice("Local branch deleted.");
      })}>Delete merged branch</button>
      <button disabled={busy || !checkoutBranch} onClick={async () => {
        if (!await studioConfirm("Save a snapshot and replace editor files with this branch?", "Checkout branch")) return;
        void action(async () => {
          await repo.sync(getProject());
          const status = await repo.status();
          if (status.some(([, head, work, stage]) => head !== 1 || work !== 1 || stage !== 1)) {
            setRows(status);
            throw new Error("Commit or remove working changes before switching branches.");
          }
          await repo.checkout(checkoutBranch);
          await onCheckout(await repo.readWorkingTree(project));
          setRows(await repo.status()); setSelected([]); setNotice("Checked out " + checkoutBranch);
        });
      }}>Checkout branch</button>
      <button disabled={busy || !checkoutBranch} onClick={() => void action(async () => {
        if (!await studioConfirm("Fast-forward the current branch to the selected branch? Commit editor changes first.", "Fast-forward")) return;
        await repo.sync(getProject());
        const result = await repo.mergeFastForward(checkoutBranch);
        const next = await repo.readWorkingTree(project);
        await onCheckout(next);
        setRows(await repo.status()); setSelected([]);
        setNotice(result.alreadyMerged ? "Already up to date." : "Fast-forward merge completed.");
      })}>Fast-forward selected branch</button>
      <button disabled={busy || !checkoutBranch || !name.trim() || !email.includes("@")} onClick={() => void action(async () => {
        if (!await studioConfirm("Merge the selected branch into the current branch? Commit editor changes first.", "Merge branch")) return;
        await repo.sync(getProject());
        const result = await repo.mergeBranch(checkoutBranch, { name, email });
        await onCheckout(await repo.readWorkingTree(project));
        setRows(await repo.status()); setSelected([]);
        setNotice(result.alreadyMerged ? "Already up to date." : "Branch merge completed.");
      })}>Merge selected branch</button>
      <button disabled={busy || !checkoutBranch} onClick={() => void action(async () => {
        await repo.sync(getProject());
        const plan = await repo.planMerge(checkoutBranch);
        setMergePlan(plan); setResolutions({});
        setNotice(plan.conflicts.length ? "Review both versions and resolve each file." : "No overlapping text changes found. Use Merge selected branch.");
      })}>Preview merge conflicts</button>
      {mergePlan && mergePlan.conflicts.length > 0 && <section aria-label="Resolve merge conflicts">
        <p>Choose or edit a resolution for each file. The branch is unchanged until you commit.</p>
        {mergePlan.conflicts.map(conflict => <fieldset key={conflict.path}><legend>{conflict.path}</legend>
          <details><summary>Common ancestor</summary><pre>{conflict.base}</pre></details>
          <details><summary>Current branch</summary><pre>{conflict.ours}</pre></details>
          <details><summary>Incoming branch</summary><pre>{conflict.theirs}</pre></details>
          {([["Current changes", conflict.ours], ["Incoming changes", conflict.theirs]] as const).map(([label, content]) =>
            <details key={label}><summary>{label} against ancestor</summary><pre>{compareStudioText(conflict.base, content).map((line, index) =>
              <span key={index} style={{ display: "block", color: line.kind === "added" ? "#269b62" : line.kind === "removed" ? "#db5656" : "inherit" }}>
                {line.kind === "added" ? "+ " : line.kind === "removed" ? "- " : "  "}{line.text}
              </span>)}</pre></details>)}
          <button onClick={() => setResolutions(old => ({ ...old, [conflict.path]: conflict.ours }))}>Use current</button>
          <button onClick={() => setResolutions(old => ({ ...old, [conflict.path]: conflict.theirs }))}>Use incoming</button>
          <button onClick={() => setResolutions(old => ({ ...old, [conflict.path]: "<<<<<<< current\n" + conflict.ours + "\n=======\n" + conflict.theirs + "\n>>>>>>> incoming" }))}>Edit both versions</button>
          <label>Resolved content <textarea value={resolutions[conflict.path] ?? ""} onChange={e => setResolutions(old => ({ ...old, [conflict.path]: e.target.value }))} /></label>
        </fieldset>)}
        <button disabled={busy || !name.trim() || !email.includes("@") || mergePlan.conflicts.some(item => !(item.path in resolutions))} onClick={() => void action(async () => {
          if (!await studioConfirm("Commit the resolved merge and update the editor?", "Commit merge")) return;
        await repo.sync(getProject());
          await repo.resolveMerge(mergePlan, mergePlan.conflicts.map(item => ({ path: item.path, content: resolutions[item.path]! })), { name, email });
          await onCheckout(await repo.readWorkingTree(project));
          setRows(await repo.status()); setSelected([]); setMergePlan(null); setNotice("Resolved merge committed.");
        })}>Commit resolved merge</button>
      </section>}
      {mergePlan && <button disabled={busy} onClick={() => { setMergePlan(null); setResolutions({}); }}>Dismiss merge preview</button>}
    </>}
    {notice && <pre role="status">{notice}</pre>}
  </section>;
}
