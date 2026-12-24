import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";

export function clientPlan(run, executable = "runium-mcp") {
  return ["codex", "claude"].map(client => {
    const version = run(client, ["--version"]);
    if (!version.ok) return { client, state: "unavailable" };
    const existing = run(client, ["mcp", "get", "runium"]);
    if (existing.ok) return { client, state: "exists" };
    // Only a documented not-found response permits adding a new entry.
    if (!/no (?:mcp )?server(?: named| found| with name)|(?:mcp )?server ['"]?runium['"]? (?:was )?not found/i.test(existing.output))
      return { client, state: "unknown" };
    const args = client === "codex"
      ? ["mcp", "add", "runium", "--", executable, "stdio"]
      : ["mcp", "add", "--transport", "stdio", "runium", "--", executable, "stdio"];
    return { client, state: "available", args };
  });
}

export function runClient(command, args) {
  const result = spawnSync(command, args, { encoding: "utf8", timeout: 15000, shell: false });
  return { ok: result.status === 0, output: String(result.stdout || "") + String(result.stderr || "") };
}

export async function setup(args) {
  const plans = clientPlan(runClient);
  console.log("Runium agent setup");
  for (const plan of plans) {
    console.log(plan.client + ": " + plan.state);
    if (plan.args) console.log("  Proposed: " + [plan.client, ...plan.args].join(" "));
  }
  if (!args.includes("--apply")) {
    console.log("Preview only. Run runium-mcp setup --apply to review and approve changes.");
    return;
  }
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error("Interactive terminal required for approval.");
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    for (const plan of plans.filter(p => p.args)) {
      const answer = await rl.question("Add Runium to " + plan.client + "? [y/N] ");
      if (!/^y(?:es)?$/i.test(answer.trim())) continue;
      // Recheck immediately before writing to preserve an entry added since preview.
      const fresh = clientPlan(runClient).find(p => p.client === plan.client);
      if (fresh.state !== "available") { console.log("Configuration changed; skipped."); continue; }
      const added = runClient(plan.client, plan.args);
      const verified = added.ok && runClient(plan.client, ["mcp", "get", "runium"]).ok;
      console.log(verified ? "Configured and verified " + plan.client : "Could not verify " + plan.client + "; inspect its MCP configuration.");
    }
  } finally { rl.close(); }
}
