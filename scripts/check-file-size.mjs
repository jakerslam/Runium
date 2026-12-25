import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const MAX_LOC = 2000;
const GRANDFATHERED = new Map([
  ["src/components/Utilities/CodeStudioWorkspace.tsx", 2869],
]);

const SKIP_DIRS = new Set(["node_modules", "dist", "public", "vendor", ".git", "test-results"]);
const EXTENSIONS = /\.(?:ts|tsx|js|jsx|mjs|cjs)$/;

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full, out);
    else if (EXTENSIONS.test(entry) && !entry.includes(".test.") && !entry.includes(".spec.")) {
      out.push(full);
    }
  }
  return out;
}

const failures = [];
for (const file of walk("src")) {
  const loc = readFileSync(file, "utf8").split("\n").length;
  const ceiling = GRANDFATHERED.get(file) ?? MAX_LOC;
  if (loc > ceiling) {
    failures.push(`${file}: ${loc} LOC (ceiling ${ceiling})`);
  }
}

if (failures.length > 0) {
  console.error("File-size ratchet failed:\n" + failures.map(f => "  - " + f).join("\n"));
  process.exit(1);
}
console.log(`File-size ratchet passed (max ${MAX_LOC} LOC; ${GRANDFATHERED.size} grandfathered).`);
