import { constants } from "node:fs";
import { lstat, realpath, open, mkdir, readdir, rename, rm, readFile, chmod } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";

export const MAX_FILE = 4 * 1024 * 1024;
export const MAX_TOTAL = 24 * 1024 * 1024;
const CHECKOUT_MAX_FILE = 32 * 1024 * 1024;
const CHECKOUT_MAX_TOTAL = 256 * 1024 * 1024;
export const hash = bytes => createHash("sha256").update(bytes).digest("hex");
export function safePath(name) {
  if (typeof name !== "string" || !name || name.length > 240 || /[\\\0:]/.test(name) || path.isAbsolute(name)) throw new Error("Invalid workspace path.");
  if (name.split("/").some(p => !p || p === "." || p === ".." || /^\.env(?:\.|$)/i.test(p) || p.startsWith(".runium-") ||
    [".git", "node_modules", "dist", "coverage", ".vite", ".runium-data", ".runium-recovery", ".npmrc", ".pnpmfile.cjs", ".npm-extension.cjs", ".npm-extension.mjs"].includes(p.toLowerCase()))) throw new Error("Protected workspace path.");
  if (/\.(?:pem|key|p12|pfx)$/i.test(name) || /^(?:id_rsa|id_ed25519|credentials\.json|\.pypirc|\.netrc|\.git-credentials)$/i.test(name.split("/").at(-1))) throw new Error("Protected workspace path.");
  return name;
}
export function decodeFiles(files) {
  if (!Array.isArray(files) || files.length > 500) throw new Error("Too many files.");
  let total = 0;
  const result = new Map();
  for (const file of files) {
    const name = safePath(file.name);
    if (result.has(name) || typeof file.content !== "string") throw new Error("Invalid or duplicate file.");
    const binary = /^data:[^,]*;base64,([A-Za-z0-9+/=]*)$/.exec(file.content);
    const bytes = binary ? Buffer.from(binary[1], "base64") : Buffer.from(file.content);
    total += bytes.length;
    if (bytes.length > MAX_FILE || total > MAX_TOTAL) throw new Error("Workspace exceeds the size limit.");
    result.set(name, { bytes, revision: hash(bytes), dataUrl: binary ? file.content.split(",")[0] : null });
  }
  return result;
}
export async function checkedPath(root, name, createParents = false) {
  const parts = safePath(name).split("/");
  const canonicalRoot = await realpath(root);
  if (canonicalRoot !== root || !(await lstat(root)).isDirectory()) throw new Error("Workspace root changed.");
  let current = root;
  for (const part of parts.slice(0, -1)) {
    current = path.join(current, part);
    if (createParents) await mkdir(current, { mode: 0o700 }).catch(e => { if (e.code !== "EEXIST") throw e; });
    const stat = await lstat(current);
    if (!stat.isDirectory() || stat.isSymbolicLink() || await realpath(current) !== current) throw new Error("Unsafe workspace directory.");
  }
  const target = path.join(current, parts.at(-1));
  const stat = await lstat(target).catch(e => { if (e.code === "ENOENT") return null; throw e; });
  if (stat && (!stat.isFile() || stat.isSymbolicLink())) throw new Error("Unsafe workspace file.");
  return target;
}
export async function readBytes(root, name, maxFile = MAX_FILE) {
  const target = await checkedPath(root, name);
  const handle = await open(target, constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > maxFile) throw new Error("File exceeds workspace limit.");
    const buf = Buffer.alloc(stat.size);
    let offset = 0;
    while (offset < buf.length) {
      const { bytesRead } = await handle.read(buf, offset, buf.length - offset, offset);
      if (!bytesRead) throw new Error("Workspace file changed while reading.");
      offset += bytesRead;
    }
    if ((await handle.stat()).size !== stat.size) throw new Error("Workspace file changed while reading.");
    return buf;
  } finally { await handle.close(); }
}
export async function writeAtomic(root, name, bytes, expected, maxFile = MAX_FILE) {
  const target = await checkedPath(root, name, true);
  const existing = await readBytes(root, name, maxFile).catch(e => { if (e.code === "ENOENT") return null; throw e; });
  if ((existing ? hash(existing) : null) !== expected) throw new Error("Workspace revision conflict: " + name);
  const temp = path.join(path.dirname(target), ".runium-" + randomUUID());
  const handle = await open(temp, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW || 0), 0o600);
  try {
    try { await handle.writeFile(bytes); await handle.sync(); } finally { await handle.close(); }
    await checkedPath(root, name);
    const current = await readBytes(root, name, maxFile).catch(e => { if (e.code === "ENOENT") return null; throw e; });
    if ((current ? hash(current) : null) !== expected) throw new Error("Workspace revision conflict: " + name);
    await rename(temp, target);
  } finally { await rm(temp, { force: true }); }
}
export async function listFiles(root, checkout = false) {
  const files = new Map();
  let total = 0;
  async function walk(dir, prefix) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const name = prefix + entry.name;
      try { safePath(name); } catch { continue; }
      if (entry.name.startsWith(".runium-")) continue;
      if (entry.isSymbolicLink()) throw new Error("Workspace contains a symlink: " + name);
      if (entry.isDirectory()) { if (name.split("/").length < 20) await walk(path.join(dir, entry.name), name + "/"); }
      else if (entry.isFile()) {
        if (files.size >= 10000) throw new Error("Workspace file limit exceeded.");
        const bytes = await readBytes(root, name, checkout ? CHECKOUT_MAX_FILE : MAX_FILE);
        total += bytes.length;
        if (total > (checkout ? CHECKOUT_MAX_TOTAL : 128 * 1024 * 1024)) throw new Error("Workspace exceeds the size limit.");
        files.set(name, { bytes, revision: hash(bytes) });
      }
    }
  }
  await walk(root, "");
  return files;
}
export function compare(base, browser, disk) {
  const conflicts = [], writes = [], deletes = [], incoming = [];
  for (const name of new Set([...base.keys(), ...browser.keys(), ...disk.keys()])) {
    const b = base.get(name)?.revision ?? null, l = browser.get(name)?.revision ?? null, r = disk.get(name)?.revision ?? null;
    if (l === r) continue;
    if (l !== b && r !== b) conflicts.push(name);
    else if (l !== b) { if (l === null) deletes.push(name); else writes.push(name); }
    else incoming.push(name);
  }
  return { conflicts, writes, deletes, incoming };
}
export async function materialize(parent, files) {
  const root = path.join(await realpath(parent), "workspace-" + randomUUID());
  await mkdir(root, { mode: 0o700 });
  try {
    for (const [name, file] of files) await writeAtomic(root, name, file.bytes, null);
    return root;
  } catch (e) { await rm(root, { recursive: true, force: true }); throw e; }
}

// Explicitly authorized checkout snapshots have a separate, bounded inventory.
// Browser uploads retain their smaller limits.
export async function checkoutManifest(root) {
  if (await realpath(root) !== root || !(await lstat(root)).isDirectory()) throw new Error("Checkout root changed.");
  const entries = [];
  let total = 0;
  async function walk(dir, prefix, depth) {
    if (depth > 20) throw new Error("Checkout exceeds directory depth limit.");
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const name = prefix + entry.name;
      try { safePath(name); } catch { continue; }
      if (entry.isSymbolicLink()) throw new Error("Checkout contains a symlink: " + name);
      if (entry.isDirectory()) await walk(path.join(dir, entry.name), name + "/", depth + 1);
      else if (entry.isFile()) {
        const stat = await lstat(path.join(dir, entry.name));
        total += stat.size;
        if (stat.size > CHECKOUT_MAX_FILE || total > CHECKOUT_MAX_TOTAL || entries.length >= 10000)
          throw new Error("Checkout exceeds snapshot limits.");
        entries.push({ name, bytes: stat.size, executable: !!(stat.mode & 0o111) });
      }
    }
  }
  await walk(root, "", 0);
  return { entries: entries.sort((a,b) => a.name.localeCompare(b.name)), total };
}
export async function snapshotCheckout(parent, root) {
  const manifest = await checkoutManifest(root);
  const destination = path.join(await realpath(parent), "workspace-" + randomUUID());
  await mkdir(destination, { mode: 0o700 });
  const base = new Map();
  try {
    for (const entry of manifest.entries) {
      const bytes = await readBytes(root, entry.name, CHECKOUT_MAX_FILE);
      if (bytes.length !== entry.bytes) throw new Error("Checkout changed during snapshot.");
      await writeAtomic(destination, entry.name, bytes, null, CHECKOUT_MAX_FILE);
      if (entry.executable) await chmod(await checkedPath(destination, entry.name), 0o700);
      base.set(entry.name, { revision: hash(bytes) });
    }
    return { root: destination, base, checkout: true };
  } catch (error) { await rm(destination, { recursive: true, force: true }); throw error; }
}
