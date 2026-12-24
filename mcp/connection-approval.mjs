import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";

export const safeDisplay = value => String(value ?? "").replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, " ").slice(0, 120);

// Approval is performed on the companion's terminal. A browser can request it,
// but cannot supply the approval or retrieve a result without its random secret.
export function createApprovalManager({ approve, now = Date.now } = {}) {
  let current;
  const expire = () => { if (current && now() >= current.expires) { current.abort.abort(); current = undefined; } };
  return {
    request(details, key) {
      expire();
      if (!approve || current) return false;
      const entry = { details, key, expires: now() + 120000, state: "pending", abort: new AbortController() };
      current = entry;
      Promise.resolve().then(() => approve(details, entry.abort.signal)).then(
        allowed => { if (current === entry) entry.state = allowed ? "approved" : "denied"; },
        () => { if (current === entry) entry.state = "denied"; }
      );
      return true;
    },
    take(key, origin) {
      expire();
      if (!current || current.key !== key || current.details.origin !== origin) return { state: "missing" };
      if (current.state === "pending") return { state: "pending" };
      const entry = current; current = undefined;
      return { state: entry.state, details: entry.details };
    },
    cancel(key, origin) {
      expire();
      if (!current || current.key !== key || current.details.origin !== origin) return false;
      current.abort.abort(); current = undefined; return true;
    },
    clear() { current?.abort.abort(); current = undefined; }
  };
}

export function terminalApproval() {
  if (!process.stdin.isTTY || !process.stderr.isTTY) return undefined;
  return async ({ origin, name, projectId, mode }, signal) => {
    const rl = createInterface({ input: process.stdin, output: process.stderr });
    try {
      const answer = await rl.question(
        "\nAuthorize Runium workspace?\nWebsite: " + safeDisplay(origin) +
        "\nProject: " + safeDisplay(name) + " (" + safeDisplay(projectId) +
        ")\nMaximum permission: " + safeDisplay(mode) +
        "\nOnly approve if you initiated this connection. [y/N] ", { signal });
      return /^y(?:es)?$/i.test(answer.trim());
    } finally { rl.close(); }
  };
}

export const newInstanceId = () => randomBytes(16).toString("hex");
