import test from "node:test";
import assert from "node:assert/strict";
import { clientPlan } from "./setup.mjs";

test("setup preserves existing and uncertain configurations", () => {
  const plans = clientPlan((client, args) => args[0] === "--version"
    ? { ok: true, output: "" }
    : { ok: client === "codex", output: "permission denied" });
  assert.deepEqual(plans.map(p => p.state), ["exists", "unknown"]);
  assert.ok(plans.every(p => !p.args));
});
test("setup proposes supported commands only for missing entries", () => {
  const plans = clientPlan((client, args) => args[0] === "--version"
    ? { ok: true, output: "" } : { ok: false, output: "No server found" }, "/path with spaces/runium-mcp");
  assert.equal(plans[0].args[4], "/path with spaces/runium-mcp");
  assert.deepEqual(plans[1].args.slice(0, 5), ["mcp", "add", "--transport", "stdio", "runium"]);
});
test("setup preserves configurations when the client home is unavailable", () => {
  const plans = clientPlan((client, args) => args[0] === "--version"
    ? { ok: true, output: "" } : { ok: false, output: "CODEX_HOME points to a path that does not exist" });
  assert.ok(plans.every(plan => plan.state === "unknown" && !plan.args));
});
