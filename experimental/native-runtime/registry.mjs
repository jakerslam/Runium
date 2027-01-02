import { open, readFile, readdir, realpath, rename, rm, lstat } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { safePath } from "./workspace.mjs";

const directory = /^(workspace|recovery)-[a-f0-9-]{36}$/;
const digest = /^[a-f0-9]{64}$/;
export const encodeBase = base => [...base].map(([name, f]) => [name, { revision: f.revision, ...(f.dataUrl ? { dataUrl: f.dataUrl } : {}) }]);
export function decodeBase(entries) {
  if (!Array.isArray(entries) || entries.length > 10000) throw new Error("Invalid workspace baseline.");
  const result = new Map();
  for (const [name, file] of entries) {
    safePath(name);
    if (result.has(name) || !digest.test(file?.revision) || (file.dataUrl && !/^data:[a-z0-9/+.-]+;base64$/i.test(file.dataUrl))) throw new Error("Invalid workspace baseline.");
    result.set(name, file);
  }
  return result;
}
export async function writeRecord(file, value) {
  const json = JSON.stringify(value);
  if (Buffer.byteLength(json) > 2 * 1024 * 1024) throw new Error("Workspace record exceeds the size limit.");
  const temp = file + "." + randomUUID() + ".tmp";
  const handle = await open(temp, "wx", 0o600);
  try { await handle.writeFile(json); await handle.sync(); } finally { await handle.close(); }
  try { await rename(temp, file); } finally { await rm(temp, { force: true }); }
}
async function readRecord(file) {
  const stat = await lstat(file);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 2 * 1024 * 1024) throw new Error("Invalid workspace record.");
  return JSON.parse(await readFile(file, "utf8"));
}
export async function loadRegistry(parent) {
  const data = await readRecord(path.join(parent, ".runium-registry.json")).catch(e => { if (e.code === "ENOENT") return { version: 1, workspaces: [] }; throw e; });
  if (data.version !== 1 || !Array.isArray(data.workspaces) || data.workspaces.length > 100) throw new Error("Unsupported workspace registry.");
  const result = new Map();
  for (const entry of data.workspaces) {
    if (!/^[a-zA-Z0-9_-]{1,200}$/.test(entry.projectId) || !directory.test(entry.directory) || !entry.directory.startsWith("workspace-")) throw new Error("Invalid workspace registry.");
    const root = path.join(parent, entry.directory);
    if (await realpath(root) !== root || !(await lstat(root)).isDirectory()) throw new Error("Workspace location changed.");
    result.set(entry.projectId, { root, base: decodeBase(entry.base), checkout: entry.checkout === true, requests: new Map() });
  }
  return result;
}
export async function saveRegistry(parent, workspaces) {
  if (workspaces.size > 100) throw new Error("Workspace registry limit reached.");
  await writeRecord(path.join(parent, ".runium-registry.json"), { version: 1, workspaces: [...workspaces].map(([projectId, p]) => ({
    projectId, directory: path.basename(p.root), checkout: p.checkout === true, base: encodeBase(p.base)
  })) });
}
export async function pendingJournals(parent, projectId, root) {
  const result = [];
  for (const name of await readdir(parent)) {
    if (!directory.test(name) || !name.startsWith("recovery-")) continue;
    const dir = path.join(parent, name);
    if (await realpath(dir) !== dir) continue;
    const journal = await readRecord(path.join(dir, ".runium-journal.json")).catch(e => { if (e.code === "ENOENT") return null; throw e; });
    if (journal?.version === 1 && journal.state === "pending" && journal.projectId === projectId && journal.directory === path.basename(root))
      result.push({ id: name, journal, dir });
  }
  return result;
}
