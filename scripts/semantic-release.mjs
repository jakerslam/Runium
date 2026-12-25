import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import {
  isExcludedCommit,
  isMergeCommitMessage,
  isReleaseCommitMessage,
  parseConventionalCommit,
  releaseLevelForCommit,
} from "./conventional-commit.mjs";

const STABLE_TAG = /^v(\d+)\.(\d+)\.(\d+)$/;
const LEVEL_RANK = { patch: 1, minor: 2, major: 3 };

export function parseSemver(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) throw new Error(`Version '${version}' is not a stable MAJOR.MINOR.PATCH value.`);
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]), raw: version };
}

export function compareSemver(left, right) {
  const a = parseSemver(left);
  const b = parseSemver(right);
  return a.major - b.major || a.minor - b.minor || a.patch - b.patch;
}

export function bumpVersion(version, level) {
  const current = parseSemver(version);
  if (level === "major") return `${current.major + 1}.0.0`;
  if (level === "minor") return `${current.major}.${current.minor + 1}.0`;
  if (level === "patch") return `${current.major}.${current.minor}.${current.patch + 1}`;
  throw new Error(`Unknown release level '${level}'. Use major, minor, or patch.`);
}

export function highestLevel(levels) {
  return levels.filter(Boolean).sort((a, b) => LEVEL_RANK[b] - LEVEL_RANK[a])[0] ?? null;
}

export function classifyReleaseCommits(commits) {
  const included = [];
  for (const commit of commits) {
    if (isExcludedCommit(commit)) continue;
    const parsed = parseConventionalCommit(commit.message);
    included.push({
      ...commit,
      parsed,
      level: parsed.ok ? releaseLevelForCommit(parsed) : null,
    });
  }
  return included;
}

export function planRelease({ currentVersion, latestTagVersion, commits, forceLevel = null }) {
  const current = parseSemver(currentVersion).raw;
  if (!latestTagVersion && (!forceLevel || forceLevel === "none")) {
    return {
      action: "baseline",
      currentVersion: current,
      nextVersion: current,
      level: null,
      reason: `No stable tag exists yet. Record v${current} as the baseline without publishing a maintenance release or rewriting earlier history.`,
      commits: classifyReleaseCommits(commits),
    };
  }
  if (latestTagVersion && compareSemver(current, latestTagVersion) > 0) {
    return {
      action: "resume",
      currentVersion: current,
      nextVersion: current,
      level: null,
      reason: `package.json is ${current} and the latest stable tag is v${latestTagVersion}. Finish the unpublished release instead of bumping again.`,
      commits: classifyReleaseCommits(commits),
    };
  }
  if (latestTagVersion && compareSemver(current, latestTagVersion) < 0) {
    throw new Error(`package.json version ${current} is behind the latest stable tag v${latestTagVersion}. Restore the package version before releasing.`);
  }

  const classified = classifyReleaseCommits(commits);
  const level = forceLevel && forceLevel !== "none" ? forceLevel : highestLevel(classified.map(commit => commit.level));
  if (!level) {
    return {
      action: latestTagVersion ? "none" : "baseline",
      currentVersion: current,
      nextVersion: current,
      level: null,
      reason: latestTagVersion
        ? "No breaking change, feature, fix, performance improvement, revert, or explicit Release-As footer since the previous release."
        : `No stable tag exists yet. Record v${current} as the baseline without publishing a maintenance release.`,
      commits: classified,
    };
  }

  const nextVersion = bumpVersion(latestTagVersion || current, level);
  if (compareSemver(nextVersion, current) <= 0) {
    throw new Error(`Computed version ${nextVersion} does not advance package version ${current}.`);
  }
  return {
    action: "release",
    currentVersion: current,
    nextVersion,
    level,
    reason: `Conventional Commits since the previous release require a ${level} bump.`,
    commits: classified,
  };
}

export function renderChangelogSection(version, commits, date = new Date().toISOString().slice(0, 10)) {
  const groups = [
    ["Breaking changes", commit => commit.parsed.ok && commit.parsed.breaking],
    ["Features", commit => commit.parsed.ok && commit.parsed.type === "feat" && !commit.parsed.breaking],
    ["Fixes", commit => commit.parsed.ok && commit.parsed.type === "fix" && !commit.parsed.breaking],
    ["Performance", commit => commit.parsed.ok && commit.parsed.type === "perf" && !commit.parsed.breaking],
    ["Reverts", commit => commit.parsed.ok && commit.parsed.type === "revert" && !commit.parsed.breaking],
    ["Maintenance", commit => commit.parsed.ok && !commit.parsed.breaking && !["feat", "fix", "perf", "revert"].includes(commit.parsed.type)],
    ["Other changes", commit => !commit.parsed.ok],
  ];
  const lines = [`## ${version} (${date})`, ""];
  for (const [title, predicate] of groups) {
    const entries = commits.filter(predicate);
    if (!entries.length) continue;
    lines.push(`### ${title}`, "");
    for (const commit of entries) {
      const scope = commit.parsed.ok && commit.parsed.scope ? `**${commit.parsed.scope}:** ` : "";
      const description = commit.parsed.ok ? commit.parsed.description : commit.message.split("\n")[0];
      lines.push(`- ${scope}${description} (${commit.sha.slice(0, 7)})`);
    }
    lines.push("");
  }
  if (lines.length === 2) lines.push("- No user-facing Conventional Commits were recorded for this release.", "");
  return lines.join("\n");
}

export function upsertChangelog(existing, section) {
  const header = "# Changelog\n\nStable versions are generated from Conventional Commits merged to `main`.\n";
  const source = existing?.trim() ? existing.replace(/\r\n/g, "\n") : `${header}\n`;
  const version = /^## (\d+\.\d+\.\d+)/m.exec(section)?.[1];
  if (version && new RegExp(`^## ${version.replaceAll(".", "\\.")}\\b`, "m").test(source)) return source.endsWith("\n") ? source : `${source}\n`;
  const marker = source.indexOf("\n## ");
  if (marker === -1) return `${source.trimEnd()}\n\n${section.trimEnd()}\n`;
  return `${source.slice(0, marker).trimEnd()}\n\n${section.trimEnd()}\n${source.slice(marker)}`;
}

export function writePackageVersion(packagePath, version) {
  const text = readFileSync(packagePath, "utf8");
  if (!/"version":\s*"\d+\.\d+\.\d+"/.test(text)) throw new Error(`${packagePath} does not contain a stable version field to update.`);
  const next = text.replace(/"version":\s*"\d+\.\d+\.\d+"/, `"version": "${version}"`);
  writeFileSync(packagePath, next);
}

function git(args, options = {}) {
  return execFileSync("git", args, { encoding: "utf8", ...options }).trim();
}

function readCommits(range) {
  const output = git(["log", "--format=%H%x1f%P%x1f%B%x1e", range]);
  if (!output) return [];
  return output.split("\x1e").map(entry => entry.trim()).filter(Boolean).map(entry => {
    const [sha, parents, ...rest] = entry.split("\x1f");
    return { sha, parentCount: parents.trim() ? parents.trim().split(/\s+/).length : 0, message: rest.join("\x1f").trim() };
  }).reverse();
}

/** GitHub merge commits hide PR titles in the body; expand them for semver planning. */
export function expandCommitsForRelease(commits) {
  const expanded = [];
  for (const commit of commits) {
    if (isReleaseCommitMessage(commit.message)) continue;
    if (commit.parentCount > 1 || isMergeCommitMessage(commit.message)) {
      const lines = commit.message.split("\n").map(line => line.trim()).filter(Boolean);
      const bodyStart = lines.length && isMergeCommitMessage(lines[0]) ? 1 : 0;
      for (const line of lines.slice(bodyStart)) {
        if (!line || isReleaseCommitMessage(line)) continue;
        expanded.push({ ...commit, message: line, parentCount: 1 });
      }
      continue;
    }
    expanded.push(commit);
  }
  return expanded;
}

export function latestStableTag(tags) {
  return tags
    .map(tag => STABLE_TAG.exec(tag))
    .filter(Boolean)
    .map(match => match[0])
    .sort((a, b) => compareSemver(a.slice(1), b.slice(1)))
    .at(-1) ?? null;
}

export function collectReleasePlan({ forceLevel = null, cwd = process.cwd() } = {}) {
  const pkg = JSON.parse(readFileSync(`${cwd}/package.json`, "utf8"));
  const tags = git(["tag", "--list", "v*"], { cwd }).split("\n").filter(Boolean);
  const latestTag = latestStableTag(tags);
  const headMessage = git(["log", "-1", "--format=%B"], { cwd });
  if (isReleaseCommitMessage(headMessage) && latestTag === `v${pkg.version}` && git(["rev-parse", `${latestTag}^{commit}`], { cwd }) === git(["rev-parse", "HEAD"], { cwd })) {
    return {
      action: "none",
      currentVersion: pkg.version,
      nextVersion: pkg.version,
      level: null,
      reason: `HEAD is the automated release commit for ${latestTag}.`,
      commits: [],
      latestTag,
    };
  }
  const range = latestTag ? `${latestTag}..HEAD` : "HEAD";
  const commits = expandCommitsForRelease(readCommits(range));
  const plan = planRelease({
    currentVersion: pkg.version,
    latestTagVersion: latestTag ? latestTag.slice(1) : null,
    commits,
    forceLevel,
  });
  return { ...plan, latestTag };
}

function writePlanOutputs(plan) {
  const output = process.env.GITHUB_OUTPUT;
  if (!output) return;
  writeFileSync(output, [
    `action=${plan.action}`,
    `version=${plan.nextVersion}`,
    `tag=v${plan.nextVersion}`,
    `level=${plan.level ?? ""}`,
    "",
  ].join("\n"), { flag: "a" });
}

function applyRelease(plan) {
  if (plan.action === "baseline") {
    console.log(plan.reason);
    return;
  }
  if (plan.action === "none") {
    console.log(plan.reason);
    return;
  }
  if (plan.action === "release") {
    writePackageVersion("package.json", plan.nextVersion);
    const changelogPath = "CHANGELOG.md";
    const existing = existsSync(changelogPath) ? readFileSync(changelogPath, "utf8") : "";
    writeFileSync(changelogPath, upsertChangelog(existing, renderChangelogSection(plan.nextVersion, plan.commits)));
  }
  if (plan.action === "resume") {
    const changelog = existsSync("CHANGELOG.md") ? readFileSync("CHANGELOG.md", "utf8") : "";
    if (!changelog.includes(`## ${plan.nextVersion}`)) {
      writeFileSync("CHANGELOG.md", upsertChangelog(changelog, renderChangelogSection(plan.nextVersion, plan.commits)));
    }
  }
}

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
  const dryRun = process.argv.includes("--dry-run");
  const apply = process.argv.includes("--apply");
  const forceArg = process.argv.find(arg => arg.startsWith("--release-as="));
  const forceLevel = forceArg ? forceArg.slice("--release-as=".length) : (process.env.RELEASE_AS || null);
  const plan = collectReleasePlan({ forceLevel: forceLevel && forceLevel !== "none" ? forceLevel : null });
  writePlanOutputs(plan);
  console.log(JSON.stringify({ action: plan.action, currentVersion: plan.currentVersion, nextVersion: plan.nextVersion, level: plan.level, reason: plan.reason }, null, 2));
  if (apply && !dryRun) applyRelease(plan);
}
