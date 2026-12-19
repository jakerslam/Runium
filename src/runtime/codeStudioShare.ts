import { deflateSync, Inflate, strToU8, strFromU8 } from "fflate";

const MAX_JSON_BYTES = 8 * 1024 * 1024;
const MAX_LINK_CHARS = 16000;

function toUrl(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function encodeStudioShare(value: unknown): string {
  const bytes = strToU8(JSON.stringify(value));
  if (bytes.length > MAX_JSON_BYTES) throw new Error("Project exceeds the sharing limit. Export a ZIP instead.");
  const encoded = "z1." + toUrl(deflateSync(bytes));
  if (encoded.length > MAX_LINK_CHARS) throw new Error("Project is too large for a share link. Export a ZIP instead.");
  return encoded;
}

/** Accept both the original URI/base64 format and bounded compressed links. */
export function decodeStudioShare(encoded: string): unknown {
  if (encoded.length > MAX_LINK_CHARS) throw new Error("Shared project exceeds the link limit.");
  if (!encoded.startsWith("z1.")) return JSON.parse(decodeURIComponent(atob(encoded)));
  const raw = encoded.slice(3);
  if (!/^[A-Za-z0-9_-]+$/.test(raw)) throw new Error("Invalid shared project.");
  const binary = atob(raw.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  const chunks: Uint8Array[] = [];
  let size = 0, finished = false;
  const inflater = new Inflate((chunk, final) => {
    size += chunk.length;
    if (size > MAX_JSON_BYTES) throw new Error("Shared project exceeds the decompression limit.");
    chunks.push(chunk); finished = final;
  });
  // Bound input chunks so expansion cannot allocate an unbounded output buffer.
  for (let i = 0; i < bytes.length; i += 256) inflater.push(bytes.subarray(i, i + 256), i + 256 >= bytes.length);
  if (!finished) throw new Error("Incomplete shared project.");
  const output = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { output.set(chunk, offset); offset += chunk.length; }
  return JSON.parse(strFromU8(output));
}
