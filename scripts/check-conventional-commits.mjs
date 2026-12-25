import { execFileSync } from "node:child_process";
import { isExcludedCommit, validateConventionalCommit } from "./conventional-commit.mjs";

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

function commitRecords(range, limit) {
  if (!range) return [];
  const args = ["log", "--format=%H%x1f%P%x1f%B%x1e"];
  if (limit) args.push(`-n${limit}`);
  args.push(range);
  const output = git(...args);
  if (!output) return [];
  return output.split("\x1e").map(entry => entry.trim()).filter(Boolean).map(entry => {
    const [sha, parents, ...rest] = entry.split("\x1f");
    return {
      sha,
      parentCount: parents.trim() ? parents.trim().split(/\s+/).length : 0,
      message: rest.join("\x1f").trim(),
    };
  });
}

const eventName = process.env.EVENT_NAME || "";
const prTitle = process.env.PR_TITLE || "";
const baseSha = process.env.BASE_SHA || "";
const headSha = process.env.HEAD_SHA || "HEAD";
const failures = [];

if (eventName === "pull_request") {
  const title = validateConventionalCommit(prTitle, { kind: "pr-title" });
  if (!title.ok) failures.push(title.error);
}

const zero = /^0+$/;
let range = "";
if (baseSha && headSha && !zero.test(baseSha)) range = `${baseSha}..${headSha}`;
else if (headSha) range = headSha;

let records = [];
try {
  records = eventName === "pull_request" || (baseSha && !zero.test(baseSha))
    ? commitRecords(range)
    : commitRecords(headSha, 1);
} catch (error) {
  fail(`Unable to read commits for Conventional Commit validation.\n${error instanceof Error ? error.message : error}\nFetch the pull request base and head, then rerun the check.`);
  process.exit(1);
}

for (const record of records) {
  if (isExcludedCommit(record)) continue;
  const result = validateConventionalCommit(record.message);
  if (!result.ok) {
    failures.push(`Commit ${record.sha.slice(0, 12)} failed validation.\n${result.error}`);
  }
}

if (failures.length) {
  fail(`${failures.join("\n\n")}\n\n${failures.length} Conventional Commit ${failures.length === 1 ? "check" : "checks"} failed.`);
} else {
  const checked = records.filter(record => !isExcludedCommit(record)).length;
  console.log(eventName === "pull_request"
    ? `Conventional Commit checks passed for the pull request title and ${checked} contributor ${checked === 1 ? "commit" : "commits"}.`
    : `Conventional Commit checks passed for ${checked} contributor ${checked === 1 ? "commit" : "commits"}.`);
}
