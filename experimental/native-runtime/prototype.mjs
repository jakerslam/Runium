import { constants } from "node:fs";
import { lstat, realpath, open } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execute = promisify(execFile);
const tools = Object.freeze({ node: ["node", "--version"], npm: ["npm", "--version"], pnpm: ["pnpm", "--version"], python: ["python3", "--version"], git: ["git", "--version"], docker: ["docker", "--version"] });
const MAX_BYTES = 1024 * 1024;

/** Fixed, explicitly requested version probes. No shell or project commands. */
export async function inspectInstalledTools() {
  return Promise.all(Object.entries(tools).map(async ([name, [executable, flag]]) => {
    try {
      const { stdout, stderr } = await execute(executable, [flag], { timeout: 3000, maxBuffer: 8192, windowsHide: true, cwd: os.tmpdir(), env: { PATH: process.env.PATH || "", HOME: os.tmpdir(), COREPACK_ENABLE_NETWORK: "0", CI: "1" } });
      return { name, available: true, version: (stdout || stderr).trim().slice(0, 200) };
    } catch { return { name, available: false, version: null }; }
  }));
}

/** Read-only prototype. The caller must explicitly authorize the root first.
 * This validates API paths; it cannot sandbox programs or prevent all filesystem races. */
export async function inspectWorkspaceFile(authorizedRoot, relativePath) {
  if (typeof relativePath !== "string" || !relativePath || relativePath.includes("\0") ||
      relativePath.includes("\\") || path.isAbsolute(relativePath) || /^[a-z]:/i.test(relativePath) ||
      relativePath.split("/").some(part => !part || part === "." || part === ".." || part.startsWith(".env") || part === ".git" || part === "node_modules")) {
    throw new Error("Invalid or protected workspace path.");
  }
  const root = await realpath(authorizedRoot);
  let current = root;
  for (const part of relativePath.split("/")) {
    current = path.join(current, part);
    if ((await lstat(current)).isSymbolicLink()) throw new Error("Workspace symlinks are not supported.");
  }
  const canonical = await realpath(current);
  const relative = path.relative(root, canonical);
  if (!relative || relative.startsWith(".." + path.sep) || relative === ".." || path.isAbsolute(relative)) throw new Error("Path leaves the workspace.");
  const handle = await open(canonical, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > MAX_BYTES) throw new Error("Workspace file is not a supported regular file.");
    const buffer = Buffer.alloc(MAX_BYTES + 1);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    if (bytesRead > MAX_BYTES) throw new Error("Workspace file exceeds the limit.");
    const content = buffer.subarray(0, bytesRead);
    return { path: relativePath, bytes: bytesRead, revision: createHash("sha256").update(content).digest("hex") };
  } finally { await handle.close(); }
}

export function assertWorkspaceRevision(expected, actual) {
  if (typeof expected !== "string" || expected !== actual) throw new Error("Workspace revision conflict.");
}
