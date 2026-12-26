import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(".github/workflows/version.yml", "utf8");
function job(name: string) {
  const match = workflow.match(new RegExp("^  " + name + ":\\n([\\s\\S]*?)(?=^  [a-z][a-z-]*:|$(?![\\s\\S]))", "m"));
  if (!match) throw new Error("Missing workflow job " + name);
  return match[1]!;
}

describe("stable release validation", () => {
  it("requires the full test, browser and production package chain before publishing", () => {
    expect(job("test")).toContain("pnpm test");
    expect(job("test")).toContain("node scripts/check-file-size.mjs");
    expect(job("browser")).toMatch(/^    needs: test$/m);
    expect(job("browser")).toContain("pnpm test:browser");
    expect(job("package")).toMatch(/^    needs: browser$/m);
    expect(job("package")).toContain("pnpm build");
    expect(job("semantic-release")).toMatch(/^    needs: package$/m);
    expect(job("semantic-release")).not.toMatch(/always\s*\(/);
  });
});
