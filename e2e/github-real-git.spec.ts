import { test, expect } from "@playwright/test";

const token = process.env.RUNIUM_GITHUB_TEST_TOKEN;
const branch = process.env.RUNIUM_GITHUB_TEST_BRANCH;

test("real GitHub clone preserves history and pushes the same local commit", async ({ page }) => {
  test.skip(!token || !branch, "Set a credential scoped to the disposable runium-git-e2e-test repository and a temporary branch.");
  await page.goto("/workspace");

  const result = await page.evaluate(async ({ token, branch }) => {
    const { openStudioGit } = await import("/src/runtime/codeStudioGit.ts");
    const id = "github-real-e2e-" + crypto.randomUUID();
    const seed = { id, name: "Runium Git integration acceptance", files: [], packages: [], tailwind: false };
    const repo = await openStudioGit(seed);
    await repo.cloneGitHub("jakerslam/runium-git-e2e-test", branch, token, undefined, true);
    const originalHistory = await repo.log();
    const remoteHistoryResponse = await fetch(
      "https://api.github.com/repos/jakerslam/runium-git-e2e-test/commits?sha=" + encodeURIComponent(branch) + "&per_page=100",
      { headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token } },
    );
    if (!remoteHistoryResponse.ok) throw new Error("Could not independently inspect the remote test history.");
    const remoteHistory = await remoteHistoryResponse.json() as { sha: string }[];
    const localHistoryIds = originalHistory.map((entry) => entry.oid);
    if (remoteHistory.length > 100 || remoteHistory.some((entry) => !localHistoryIds.includes(entry.sha)) || localHistoryIds.length !== remoteHistory.length) {
      throw new Error("The clone did not preserve the complete remote branch history.");
    }
    const localProbeBranch = "runium-local-acceptance-" + crypto.randomUUID().slice(0, 8);
    await repo.branch(localProbeBranch);
    const localBranches = await repo.branches();
    if (!localBranches.includes(localProbeBranch)) throw new Error("The local branch was not created.");
    const originalProject = await repo.readWorkingTree(seed);
    const path = "runium-real-git-acceptance-" + crypto.randomUUID().slice(0, 8) + ".txt";
    const content = "Runium browser Git integration acceptance: " + branch + "\n";
    const changedProject = {
      ...originalProject,
      files: [...originalProject.files.filter((file) => file.name !== path), {
        id: crypto.randomUUID(), name: path, lang: "js" as const, content,
      }],
    };
    await repo.sync(changedProject);
    await repo.stage([path]);
    const commit = await repo.commit("Verify Runium browser Git push", {
      name: "Runium Git acceptance", email: "runium-git-acceptance@example.invalid",
    });
    await repo.pushGitHub(token);
    const synchronized = await repo.remoteStatus();

    const apiRoot = "https://api.github.com/repos/jakerslam/runium-git-e2e-test";
    const api = async (path: string, method = "GET", body?: unknown) => {
      const response = await fetch(apiRoot + path, {
        method,
        headers: {
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          Authorization: "Bearer " + token,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      if (!response.ok) throw new Error("Remote fixture update failed with HTTP " + response.status);
      return await response.json() as Record<string, any>;
    };
    const remoteCommit = await api("/git/commits/" + synchronized.remote);
    const upstreamFile = "runium-upstream-acceptance.txt";
    const upstreamBlob = await api("/git/blobs", "POST", {
      content: "Upstream change pulled by Runium browser Git.\n", encoding: "utf-8",
    });
    const upstreamTree = await api("/git/trees", "POST", {
      base_tree: (remoteCommit.tree as { sha: string }).sha,
      tree: [{ path: upstreamFile, mode: "100644", type: "blob", sha: upstreamBlob.sha }],
    });
    const upstream = await api("/git/commits", "POST", {
      message: "Prepare upstream pull acceptance",
      tree: upstreamTree.sha,
      parents: [synchronized.remote],
    });
    await api("/git/refs/heads/" + encodeURIComponent(branch), "PATCH", { sha: upstream.sha, force: false });
    await repo.fetchGitHub(token);
    await repo.pullGitHub(changedProject);
    const pulledProject = await repo.readWorkingTree(changedProject);
    const pulledStatus = await repo.remoteStatus();
    const historyAfterPull = (await repo.log()).map((entry) => entry.oid);
    const reopenedRepo = await openStudioGit(seed);
    const historyAfterFreshFilesystemOpen = (await reopenedRepo.log()).map((entry) => entry.oid);

    const conflictPath = "runium-conflict-acceptance-" + crypto.randomUUID().slice(0, 8) + ".txt";
    const localResolution = "Resolved by combining both branches in Runium.\n";
    const localConflictProject = {
      ...pulledProject,
      files: [...pulledProject.files, {
        id: crypto.randomUUID(), name: conflictPath, lang: "js" as const,
        content: "Local branch version.\n",
      }],
    };
    await repo.sync(localConflictProject);
    await repo.stage([conflictPath]);
    const localConflictCommit = await repo.commit("Create local conflict for acceptance", {
      name: "Runium Git acceptance", email: "runium-git-acceptance@example.invalid",
    });

    const conflictBase = await api("/git/commits/" + upstream.sha);
    const conflictBlob = await api("/git/blobs", "POST", {
      content: "Remote branch version.\n", encoding: "utf-8",
    });
    const conflictTree = await api("/git/trees", "POST", {
      base_tree: (conflictBase.tree as { sha: string }).sha,
      tree: [{ path: conflictPath, mode: "100644", type: "blob", sha: conflictBlob.sha }],
    });
    const remoteConflictCommit = await api("/git/commits", "POST", {
      message: "Create remote conflict for acceptance",
      tree: conflictTree.sha,
      parents: [upstream.sha],
    });
    await api("/git/refs/heads/" + encodeURIComponent(branch), "PATCH", {
      sha: remoteConflictCommit.sha, force: false,
    });
    await repo.fetchGitHub(token);
    const conflictPlan = await repo.planMerge(await repo.remoteBranch());
    if (!conflictPlan.conflicts.some((item) => item.path === conflictPath)) {
      throw new Error("Runium did not identify the controlled same-file conflict.");
    }
    await repo.resolveMerge(conflictPlan, [{ path: conflictPath, content: localResolution }], {
      name: "Runium Git acceptance", email: "runium-git-acceptance@example.invalid",
    });
    const mergeCommit = (await repo.log())[0]?.oid;
    if (!mergeCommit) throw new Error("Runium did not create a merge commit.");
    const resolvedProject = await repo.readWorkingTree(pulledProject);
    await repo.pushGitHub(token);
    const resolvedStatus = await repo.remoteStatus();

    return {
      id,
      originalHistory: originalHistory.map((entry) => entry.oid),
      commit,
      synchronized,
      upstreamCommit: upstream.sha,
      upstreamFile,
      pulledPaths: pulledProject.files.map((file) => file.name),
      pulledStatus,
      historyAfterPull,
      historyAfterFreshFilesystemOpen,
      conflictPath,
      localConflictCommit,
      remoteConflictCommit: remoteConflictCommit.sha,
      mergeCommit,
      resolvedContent: resolvedProject.files.find((file) => file.name === conflictPath)?.content,
      resolvedStatus,
    };
  }, { token: token!, branch: branch! });

  expect(result.originalHistory.length).toBeGreaterThan(0);
  expect(result.synchronized.remote).toBe(result.commit);
  expect(result.synchronized.ahead).toBe(0);
  expect(result.synchronized.behind).toBe(0);
  expect(result.pulledPaths).toContain(result.upstreamFile);
  expect(result.pulledStatus.remote).toBe(result.upstreamCommit);
  expect(result.pulledStatus.ahead).toBe(0);
  expect(result.pulledStatus.behind).toBe(0);
  expect(result.historyAfterPull).toContain(result.commit);
  expect(result.historyAfterPull).toContain(result.upstreamCommit);
  expect(result.historyAfterFreshFilesystemOpen).toContain(result.upstreamCommit);
  expect(result.resolvedContent).toBe("Resolved by combining both branches in Runium.\n");
  expect(result.resolvedStatus.remote).toBe(result.mergeCommit);
  expect(result.resolvedStatus.ahead).toBe(0);
  expect(result.resolvedStatus.behind).toBe(0);

  await page.reload();
  const persisted = await page.evaluate(async ({ id, commit, upstreamCommit, upstreamFile, mergeCommit, conflictPath }) => {
    const { openStudioGit } = await import("/src/runtime/codeStudioGit.ts");
    const seed = { id, name: "Runium Git integration acceptance", files: [], packages: [], tailwind: false };
    const repo = await openStudioGit(seed);
    const project = await repo.readWorkingTree(seed);
    const upstreamContent = project.files.find((file) => file.name === upstreamFile)?.content;
    const conflictContent = project.files.find((file) => file.name === conflictPath)?.content;
    return {
      exists: await repo.isRepository(),
      history: (await repo.log()).map((entry) => entry.oid),
      commit,
      upstreamCommit,
      upstreamContent,
      mergeCommit,
      conflictContent,
    };
  }, {
    id: result.id,
    commit: result.commit,
    upstreamCommit: result.upstreamCommit,
    upstreamFile: result.upstreamFile,
    mergeCommit: result.mergeCommit,
    conflictPath: result.conflictPath,
  });
  expect(persisted.exists).toBe(true);
  expect(persisted.history).toContain(result.commit);
  expect(persisted.history).toContain(result.upstreamCommit);
  expect(persisted.history).toContain(result.mergeCommit);
  expect(persisted.upstreamContent).toContain("pulled by Runium");
  expect(persisted.conflictContent).toBe("Resolved by combining both branches in Runium.\n");
});
