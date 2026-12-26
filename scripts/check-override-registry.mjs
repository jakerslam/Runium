import fs from "node:fs";
import assert from "node:assert/strict";
const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
const overrides = read("package.json").pnpm?.overrides ?? {};
const registry = read("docs/architecture/dependency-overrides.json").overrides;
assert.equal(new Set(registry.map(item => item.selector)).size, registry.length, "Duplicate registry selectors");
assert.deepEqual(Object.fromEntries(registry.map(item => [item.selector, item.required])), overrides, "Override registry differs from package.json");
for (const item of registry) {
  assert.ok(item.reason && item.removalCondition && item.lastVerified, `Incomplete registry entry: ${item.selector}`);
}
console.log(`Verified ${registry.length} override registry entries.`);
