"use client";
import { useEffect, useState } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import type { openStudioGit, StudioMergePlan } from "../../runtime/codeStudioGit";
import { compareStudioText } from "../../runtime/codeStudioDiff";
import type { GitHubSnapshot } from "../../runtime/codeStudioGitHub";

export function CodeStudioGitPanel({ project, getProject, onCheckout, onClone }: { project: SandboxProject; getProject: () => SandboxProject; onCheckout: (project: SandboxProject) => Promise<void>; onClone: (project: SandboxProject) => void }) {
  const [repo, setRepo] = useState<Awaited<ReturnType<typeof openStudioGit>> | null>(null);
  const [rows, setRows] = useState<[string, number, number, number][]>([]);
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
  const [mergePlan, setMergePlan] = useState<StudioMergePlan | null>(null);
  const [resolutions, setResolutions] = useState<Record<string, string>>({});
  const [remoteUrl, setRemoteUrl] = useState("");
  const [ghRepo, setGhRepo] = useState("");
  const [ghToken, setGhToken] = useState("");
  const [ghBranches, setGhBranches] = useState<string[]>([]);
  const [ghBranch, setGhBranch] = useState("");
  const [ghSnapshot, setGhSnapshot] = useState<GitHubSnapshot | null>(project.github ?? null);
  const [ghBase, setGhBase] = useState<SandboxProject | null>(null);
  const [ghPending, setGhPending] = useState<SandboxProject | null>(null);
  const [ghMessage, setGhMessage] = useState("");
  const [ghConflict, setGhConflict] = useState<string[]>([]);
  const github = async () => (await import("../../runtime/codeStudioGitHub")).githubClient(ghToken);
  const importGithub = async () => {
    const result = await (await github()).download(ghRepo, ghBranch, { ...getProject(), id: crypto.randomUUID(), name: ghRepo });
    onClone({ ...result.project, github: result.snapshot });
    setNotice("Imported into a new project.");
  };
  const pullGithub = async () => {
    if (!ghSnapshot) return;
    const baseline = ghBase ?? (await (await github()).download(ghSnapshot.repository, ghSnapshot.sha, getProject())).project;
    const incoming = await (await github()).download(ghSnapshot.repository, ghSnapshot.branch, getProject());
    const local = getProject();
    const base = new Map(baseline.files.map(f => [f.name, f]));
    const ours = new Map(local.files.map(f => [f.name, f]));
    const theirs = new Map(incoming.project.files.map(f => [f.name, f]));
    const conflicts: string[] = [];
    const files: SandboxProject["files"] = [];
    for (const path of new Set([...base.keys(), ...ours.keys(), ...theirs.keys()])) {
      const b = base.get(path), o = ours.get(path), t = theirs.get(path);
      const same = (a: typeof b, c: typeof b) => a?.content === c?.content;
      if (!same(o, b) && !same(t, b) && !same(o, t)) conflicts.push(path);
      const chosen = same(o, b) ? t : o;
      if (chosen) files.push(chosen);
    }
    if (conflicts.length) {
      setGhConflict(conflicts);
      setGhPending(incoming.project);
      setPendingSnapshot(incoming.snapshot);
      setNotice("Conflicting paths: " + conflicts.join(", ") + ". Review and resolve before applying.");
      return;
    }
    await onCheckout({ ...local, files, github: incoming.snapshot });
    setGhBase(incoming.project); setGhSnapshot(incoming.snapshot);
    setNotice("Pulled upstream; non-conflicting local changes retained.");
  };
  const [pendingSnapshot, setPendingSnapshot] = useState<GitHubSnapshot | null>(null);
  useEffect(() => {
    let live = true;
    void import("../../runtime/codeStudioGit").then(({ openStudioGit }) => openStudioGit(project)).then(async current => {
      if (!await current.isRepository()) return;
      const [status, refs] = await Promise.all([current.status(), current.branches()]);
      if (live) { setRepo(current); setRows(status); setBranches(refs); }
    }).catch(() => undefined);
    return () => { live = false; };
  }, [project.id]);
  const action = async (fn: () => Promise<void>) => {
    setBusy(true); setNotice("");
    try { await fn(); } catch (error) { setNotice(error instanceof Error ? error.message : "Git operation failed."); }
    finally { setBusy(false); }
  };
  const refresh = async (current: NonNullable<typeof repo>) => {
    await current.sync(getProject()); setRows(await current.status()); setBranches(await current.branches()); setSelected([]);
  };
  return <section className="cp-dock-panel cp-history-panel" aria-label="Local Git">
    <header><strong>Git workspace</strong></header>
    <details open><summary>GitHub connection</summary>
      <p>Token is kept in memory only. Use a fine-grained GitHub token with repository Contents permissions. Private imports stay in this browser.</p>
      <label>GitHub repository <input value={ghRepo} onChange={e => setGhRepo(e.target.value)} placeholder="owner/repository" /></label>
      <label>GitHub token <input type="password" autoComplete="off" value={ghToken} onChange={e => setGhToken(e.target.value)} /></label>
      <button disabled={busy || !ghRepo.trim()} onClick={() => void action(async () => {
        const result = await (await github()).branches(ghRepo);
        setGhBranches(result.branches); setGhBranch(result.defaultBranch);
      })}>Connect GitHub</button>
      <label>GitHub branch <select value={ghBranch} onChange={e => setGhBranch(e.target.value)}>
        <option value="">Select branch</option>{ghBranches.map(b => <option key={b}>{b}</option>)}
      </select></label>
      <button disabled={busy || !ghBranch} onClick={() => void action(importGithub)}>Import GitHub repository</button>
      <button disabled={busy || !ghBranch} onClick={() => void action(async () => {
        const result = await (await github()).download(ghRepo, ghBranch, getProject());
        setGhSnapshot(result.snapshot); setGhBase(result.project);
        await onCheckout({ ...getProject(), github: result.snapshot });
        setNotice("Connected baseline. Editor files are unchanged.");
      })}>Connect current project</button>
      {ghSnapshot && <>
        <p>{ghSnapshot.repository} / {ghSnapshot.branch} @ {ghSnapshot.sha.slice(0, 8)}</p>
        <label>New GitHub branch <input value={branch} onChange={e => setBranch(e.target.value)} /></label>
        <button disabled={busy || !ghToken || !/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(branch)} onClick={() => void action(async () => {
          if (!window.confirm("Create this branch on GitHub?")) return;
          await (await github()).createBranch(ghSnapshot, branch);
          setNotice("Branch created on GitHub. Reconnect to select it."); setBranch("");
        })}>Create GitHub branch</button>
        <a href={"https://github.com/" + ghSnapshot.repository + "/compare/" + encodeURIComponent(ghSnapshot.branch) + "?expand=1"} target="_blank" rel="noreferrer">Open GitHub comparison</a>
        <button disabled={busy} onClick={() => void action(async () => {
          const before = ghBase?.files ?? [];
          const after = getProject().files;
          setDiff(null);
          setNotice([...new Set([...before.map(f => f.name), ...after.map(f => f.name)])].filter(p =>
            before.find(f => f.name === p)?.content !== after.find(f => f.name === p)?.content).join("\n") || "No changes.");
        })}>Review GitHub changes</button>
        <button disabled={busy} onClick={() => void action(pullGithub)}>Pull GitHub changes</button>
        {ghPending && pendingSnapshot && <fieldset><legend>Resolve upstream conflicts</legend>
          {ghConflict.map(path => <label key={path}>{path}
            <pre>Local: {getProject().files.find(f => f.name === path)?.content ?? "(deleted)"}</pre>
            <pre>Upstream: {ghPending.files.find(f => f.name === path)?.content ?? "(deleted)"}</pre>
          </label>)}
          {(["local", "upstream"] as const).map(choice => <button key={choice} disabled={busy} onClick={() => void action(async () => {
            const local = getProject();
            const map = new Map(ghPending.files.map(f => [f.name, f]));
            for (const path of new Set([...local.files.map(f => f.name), ...map.keys()])) {
              const o = local.files.find(f => f.name === path), b = ghBase?.files.find(f => f.name === path);
              if (ghConflict.includes(path) ? choice === "local" : o?.content !== b?.content) {
                if (o) map.set(path, o); else map.delete(path);
              }
            }
            await onCheckout({ ...local, files: [...map.values()], github: pendingSnapshot });
            setGhBase(ghPending); setGhSnapshot(pendingSnapshot); setGhPending(null); setPendingSnapshot(null); setGhConflict([]);
            setNotice("Conflict choices applied. Review before pushing.");
          })}>Resolve all with {choice}</button>)}
        </fieldset>}
        <label>GitHub commit message <input value={ghMessage} onChange={e => setGhMessage(e.target.value)} /></label>
        <button disabled={busy || !ghToken || !ghMessage.trim() || !!ghPending} onClick={() => void action(async () => {
          if (!window.confirm("Push current editor files to " + ghSnapshot.repository + " / " + ghSnapshot.branch + "?")) return;
          const current = getProject();
          const snapshot = await (await github()).push(ghSnapshot, current, ghMessage);
          setGhSnapshot(snapshot);
          await onCheckout({ ...current, github: snapshot });
          setGhBase(structuredClone(current)); setGhMessage(""); setNotice("Pushed to GitHub.");
        })}>Push to GitHub</button>
      </>}
    </details>
    <p>Browser-local repository. Refresh copies the current editor files into Git; commits never push to a remote.</p>
    <details><summary>Clone public repository</summary>
      <p>Direct HTTPS and browser CORS are required. Creates a separate project; private repositories and proxies are unsupported.</p>
      <label>Public repository URL <input type="url" value={remoteUrl} onChange={event => setRemoteUrl(event.target.value)} placeholder="https://host/owner/repo.git" /></label>
      <button disabled={busy || !remoteUrl.trim()} onClick={() => void action(async () => {
        if (!window.confirm("Download this public repository into a new local project?")) return;
        const copy = { ...structuredClone(getProject()), id: crypto.randomUUID(), name: "Cloned repository", files: [], folders: [], entryFile: undefined };
        const current = await (await import("../../runtime/codeStudioGit")).openStudioGit(copy);
        await current.clonePublic(remoteUrl.trim());
        onClone(await current.readWorkingTree(copy));
      })}>Clone into new project</button>
    </details>
    {!repo && <label>Import local Git archive <input type="file" accept=".zip,application/zip" disabled={busy} onChange={event => {
      const file = event.target.files?.[0]; event.target.value = "";
      if (!file || !window.confirm("Import repository history and replace editor files? A snapshot will be saved first.")) return;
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
        if (!window.confirm("Fetch updates from this repository's public origin?")) return;
        await repo.fetchPublic(); setNotice("Public origin fetched.");
      })}>Fetch public origin</button>
      <button disabled={busy} onClick={() => void action(async () => {
        if (!window.confirm("Pull public origin using fast-forward only? Commit local changes first.")) return;
        await repo.pullPublic(getProject());
        await onCheckout(await repo.readWorkingTree(getProject()));
        setRows(await repo.status()); setNotice("Public origin pulled.");
      })}>Pull public origin</button>
      <button disabled={busy} onClick={() => void action(async () => {
        const bytes = await repo.exportRepository();
        const url = URL.createObjectURL(new Blob([bytes], { type: "application/zip" }));
        const anchor = document.createElement("a"); anchor.href = url; anchor.download = "code-studio-git.zip"; anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      })}>Export local Git archive</button>
      {rows.map(([path, head, work, stage]) => <label key={path}><input type="checkbox" checked={selected.includes(path)} onChange={() => setSelected(old => old.includes(path) ? old.filter(p => p !== path) : [...old, path])} /> {path} · {head === work && work === stage ? "clean" : stage === work ? "staged" : "changed"}</label>)}
      <button disabled={busy || selected.length !== 1} onClick={() => void action(async () => {
        const path = selected[0]!;
        const bytes = await repo.headFile(path);
        const current = project.files.find(file => file.name === path);
        if (current?.content.startsWith("data:")) throw new Error("Binary files cannot be displayed as text diffs.");
        setDiff({ path, before: bytes ? new TextDecoder().decode(bytes) : "", after: current?.content ?? "" });
      })}>Compare selected to HEAD</button>
      {diff && <details open><summary>Diff: {diff.path}</summary><pre>{compareStudioText(diff.before, diff.after).map((line, index) =>
        <span key={index} style={{ display: "block", color: line.kind === "added" ? "#269b62" : line.kind === "removed" ? "#db5656" : "inherit" }}>
          {line.kind === "added" ? "+ " : line.kind === "removed" ? "- " : "  "}{line.text}
        </span>)}</pre></details>}
      <button disabled={busy || selected.length !== 1} onClick={() => void action(async () => {
        const path = selected[0]!;
        const bytes = await repo.headFile(path);
        if (!bytes) throw new Error("File is not present in HEAD.");
        const file = project.files.find(item => item.name === path);
        if (!file || file.content.startsWith("data:")) throw new Error("Restore currently supports existing text files only.");
        if (!window.confirm("Restore " + path + " from HEAD? A project snapshot will be saved first.")) return;
        await onCheckout({ ...project, files: project.files.map(item => item.name === path ? { ...item, content: new TextDecoder().decode(bytes) } : item) });
        setDiff(null); setNotice("Restored " + path + " in the editor.");
      })}>Restore selected from HEAD</button>
      <button disabled={busy || !selected.length} onClick={() => void action(async () => { await repo.stage(selected); setRows(await repo.status()); setSelected([]); })}>Stage selected</button>
      <button disabled={busy || !selected.length} onClick={() => void action(async () => { await repo.unstage(selected); setRows(await repo.status()); setSelected([]); })}>Unstage selected</button>
      <label>Commit message <input value={message} onChange={e => setMessage(e.target.value)} /></label>
      <label>Author <input value={name} onChange={e => setName(e.target.value)} /></label>
      <label>Email <input type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
      <button disabled={busy || !message || !name || !email} onClick={() => void action(async () => {
        const oid = await repo.commit(message, { name, email }); setNotice("Committed " + oid); setMessage(""); setRows(await repo.status());
      })}>Commit staged files</button>
      <button disabled={busy} onClick={() => void action(async () => {
        const commits = await repo.log(); setNotice(commits.map(item => item.oid.slice(0, 8) + " " + item.commit.message).join("\n"));
      })}>Show history</button>
      <label>New branch <input value={branch} onChange={e => setBranch(e.target.value)} /></label>
      <button disabled={busy || !branch.trim()} onClick={() => void action(async () => {
        await repo.branch(branch.trim()); setBranches(await repo.branches()); setNotice("Branch created."); setBranch("");
      })}>Create branch</button>
      <label>Checkout branch <select value={checkoutBranch} onChange={e => setCheckoutBranch(e.target.value)}>
        <option value="">Select branch</option>{branches.map(ref => <option key={ref} value={ref}>{ref}</option>)}
      </select></label>
      <button disabled={busy || !checkoutBranch} onClick={() => {
        if (!window.confirm("Save a snapshot and replace editor files with this branch?")) return;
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
        if (!window.confirm("Fast-forward the current branch to the selected branch? Commit editor changes first.")) return;
        await repo.sync(getProject());
        const result = await repo.mergeFastForward(checkoutBranch);
        const next = await repo.readWorkingTree(project);
        await onCheckout(next);
        setRows(await repo.status()); setSelected([]);
        setNotice(result.alreadyMerged ? "Already up to date." : "Fast-forward merge completed.");
      })}>Fast-forward selected branch</button>
      <button disabled={busy || !checkoutBranch || !name.trim() || !email.includes("@")} onClick={() => void action(async () => {
        if (!window.confirm("Merge the selected branch into the current branch? Commit editor changes first.")) return;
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
          if (!window.confirm("Commit the resolved merge and update the editor?")) return;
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
