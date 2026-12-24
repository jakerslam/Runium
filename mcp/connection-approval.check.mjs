import test from "node:test";
import assert from "node:assert/strict";
import { createApprovalManager, safeDisplay } from "./connection-approval.mjs";

test("approval is origin bound, single use, and cannot be supplied by the browser", async () => {
  let decide;
  const manager = createApprovalManager({ approve: () => new Promise(resolve => { decide = resolve; }) });
  const details = { origin: "https://runium.vercel.app", projectId: "one", name: "One", mode: "read" };
  assert.equal(manager.request(details, "secret"), true);
  assert.equal(manager.request(details, "other"), false);
  await Promise.resolve();
  assert.deepEqual(manager.take("secret", "https://evil.example"), { state: "missing" });
  assert.deepEqual(manager.take("secret", details.origin), { state: "pending" });
  decide(true);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(manager.take("secret", details.origin), { state: "approved", details });
  assert.deepEqual(manager.take("secret", details.origin), { state: "missing" });
});
test("expired and cancelled requests cannot be claimed", async () => {
  let time = 0;
  const manager = createApprovalManager({ approve: async () => true, now: () => time });
  const details = { origin: "https://runium.vercel.app" };
  manager.request(details, "one");
  time = 120001;
  assert.deepEqual(manager.take("one", details.origin), { state: "missing" });
  manager.request(details, "two");
  assert.equal(manager.cancel("two", "https://evil.example"), false);
  assert.equal(manager.cancel("two", details.origin), true);
  assert.deepEqual(manager.take("two", details.origin), { state: "missing" });
  assert.equal(createApprovalManager().request(details, "three"), false);
});
test("terminal display strips control characters", () => {
  assert.equal(safeDisplay("a\u001b[31m\nb"), "a [31m b");
});
