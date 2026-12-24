/** Reject likely credentials before a local history is published to an empty repository. */
export function assertPublishableGitFile(path: string, bytes: Uint8Array) {
  const parts = path.toLowerCase().split(/[\\/]/);
  const name = parts.at(-1) ?? "";
  if (parts.some(part => part === ".git" || part === ".env" || part.startsWith(".env.") ||
      part.endsWith(".env") || part === "secrets" || part === "credentials") ||
      /(?:^|[._-])(secrets?|credentials?|tokens?|private)(?:[._-]|$)/i.test(name) ||
      /^(?:id_rsa|id_ed25519|authorized_keys)$/i.test(name) || /\.(?:pem|key|p12|pfx)$/i.test(name)) {
    throw new Error("Protected file in Git history: " + path);
  }
  const text = new TextDecoder().decode(bytes);
  if (/-----BEGIN [^-]*PRIVATE KEY-----|\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-(?:proj-)?[A-Za-z0-9_-]{20,}|AIza[A-Za-z0-9_-]{30,}|AKIA[A-Z0-9]{16})\b|(?:api[_-]?key|access[_-]?token|secret[_-]?key)\s*[:=]\s*["'][A-Za-z0-9_./+=-]{16,}["']/i.test(text)) {
    throw new Error("Possible credential in Git history: " + path);
  }
}
