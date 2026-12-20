import { expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import git from "isomorphic-git";

it("preserves actual Git commit ancestry through clone, push, fetch and fast-forward", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "runium-git-"));
  const bare = path.join(root, "remote.git"), seed = path.join(root, "seed"), client = path.join(root, "client");
  const run = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  try {
    fs.mkdirSync(seed); fs.mkdirSync(client);
    run(root, "init", "--bare", "--initial-branch=main", bare);
    run(seed, "init", "--initial-branch=main");
    run(seed, "config", "user.name", "Test"); run(seed, "config", "user.email", "test@example.org");
    fs.writeFileSync(path.join(seed, "index.html"), "initial");
    run(seed, "add", "."); run(seed, "commit", "-m", "initial");
    run(seed, "remote", "add", "origin", bare); run(seed, "push", "origin", "main");
    const initial = run(seed, "rev-parse", "HEAD");
    // Native Git provides a real local transport for the fixture; isomorphic-git
    // operates on the resulting repository and creates the commit being pushed.
    run(root, "clone", bare, client);
    expect(await git.resolveRef({ fs, dir: client, ref: "HEAD" })).toBe(initial);
    fs.writeFileSync(path.join(client, "index.html"), "local");
    await git.add({ fs, dir: client, filepath: "index.html" });
    const local = await git.commit({ fs, dir: client, message: "local", author: { name: "Test", email: "test@example.org" } });
    run(client, "push", "origin", "main");
    expect(run(bare, "rev-parse", "refs/heads/main")).toBe(local);
    expect(run(bare, "rev-parse", "refs/heads/main^")).toBe(initial);
    run(seed, "pull", "--ff-only", "origin", "main");
    fs.writeFileSync(path.join(seed, "index.html"), "upstream");
    run(seed, "add", "."); run(seed, "commit", "-m", "upstream"); run(seed, "push", "origin", "main");
    const upstream = run(seed, "rev-parse", "HEAD");
    run(client, "fetch", "origin");
    await git.merge({ fs, dir: client, ours: "main", theirs: "refs/remotes/origin/main", fastForwardOnly: true });
    expect(await git.resolveRef({ fs, dir: client, ref: "HEAD" })).toBe(upstream);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
