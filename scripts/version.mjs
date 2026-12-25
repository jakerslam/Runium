import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const { version: base } = JSON.parse(readFileSync("package.json", "utf8"));
function git(...args) {
  try { return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); }
  catch { return ""; }
}
const sha = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || git("rev-parse", "HEAD");
const run = process.env.RUNIUM_BUILD_NUMBER;
if (run && !/^\d+$/.test(run)) throw new Error("Invalid build number.");
const deployed = Boolean(process.env.VERCEL || process.env.VERCEL_GIT_COMMIT_SHA);
const released = process.env.RUNIUM_RELEASE === "1";
const version = released ? base : run ? `${base}-build.${run}` : deployed ? base : `${base}-dev`;
const info = { version, commit: sha || "unknown", build: run || null };
writeFileSync("src/version.generated.json", JSON.stringify(info, null, 2) + "\n");
console.log(version);
