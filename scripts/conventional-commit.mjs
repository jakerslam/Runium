export const COMMIT_TYPES = ["feat", "fix", "perf", "refactor", "test", "docs", "style", "ci", "build", "chore", "revert"];

const TYPE_SET = new Set(COMMIT_TYPES);
const HEADER = /^(?<type>[A-Za-z]+)(?:\((?<scope>[^()\r\n]+)\))?(?<breaking>!)?: (?<description>\S.*)$/;
const RELEASE_HEADER = /^chore\(release\): \d+\.\d+\.\d+$/;
const MERGE_HEADER = /^Merge (pull request #\d+|branch |remote-tracking branch |commit )/;

export function formatConventionalCommitHelp(received, problems) {
  const lines = [
    "Commit message is not a Conventional Commit.",
    "",
    `  Received: ${received || "(empty)"}`,
    "",
    ...problems.map(problem => `  - ${problem}`),
    "",
    "  Use: <type>(<optional-scope>): <description>",
    "  Breaking change: <type>(<optional-scope>)!: <description>",
    "  Or add a footer line: BREAKING CHANGE: <description>",
    `  Types: ${COMMIT_TYPES.join(", ")}`,
    "  Examples:",
    "    fix: restore preview title checks after iframe reload",
    "    feat(editor): add split editor groups",
    "    feat(storage)!: replace the workspace persistence format",
    "",
    "  Squash-merge pull request titles must use the same format.",
    "  Legitimate merge commits and automated chore(release) commits are excluded.",
  ];
  return lines.join("\n");
}

export function parseConventionalCommit(message) {
  const text = String(message ?? "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const lines = text.split("\n");
  const header = (lines[0] ?? "").trim();
  const body = lines.slice(1).join("\n");
  const problems = [];

  if (!header) {
    problems.push("The message is empty. Start with a supported type, a colon, and a short description.");
    return { ok: false, header, problems };
  }

  const match = HEADER.exec(header);
  if (!match) {
    if (!header.includes(":")) {
      problems.push("Missing a colon after the type. Example: fix: restore the preview title.");
    } else if (!/: \S/.test(header)) {
      problems.push("Add a space and a description after the colon. Example: fix: restore the preview title.");
    } else {
      problems.push("The header must be '<type>(<optional-scope>): <description>' or the same form with '!' before the colon.");
    }
    if (/^[A-Z][a-z]+(?:\(|!?:)/.test(header)) problems.push("Types are lowercase. Use 'fix', not 'Fix'.");
    return { ok: false, header, problems };
  }

  const type = match.groups.type;
  const scope = match.groups.scope?.trim() ?? "";
  const description = match.groups.description.trim();
  const bang = Boolean(match.groups.breaking);

  if (type !== type.toLowerCase()) problems.push(`Type '${type}' must be lowercase.`);
  if (!TYPE_SET.has(type.toLowerCase())) {
    problems.push(`Unsupported type '${type}'. Use one of: ${COMMIT_TYPES.join(", ")}.`);
  }
  if (match.groups.scope !== undefined && !scope) {
    problems.push("Scope parentheses are empty. Omit the scope or name one, for example feat(editor): add tabs.");
  }
  if (scope && /\s/.test(scope)) {
    problems.push(`Scope '${scope}' contains whitespace. Use a short scope such as feat(editor).`);
  }
  if (!description) problems.push("The description is empty. Say what changed after the colon.");

  const breakingFooter = /(?:^|\n)BREAKING(?: |-)CHANGE: \S/.test(body);
  if (problems.length) return { ok: false, header, type: type.toLowerCase(), scope, description, breaking: bang || breakingFooter, problems };

  return {
    ok: true,
    header,
    type: type.toLowerCase(),
    scope,
    description,
    breaking: bang || breakingFooter,
    body,
    problems: [],
  };
}

export function isReleaseCommitMessage(message) {
  const header = String(message ?? "").replace(/\r\n/g, "\n").split("\n")[0].trim();
  return RELEASE_HEADER.test(header);
}

export function isMergeCommitMessage(message) {
  const header = String(message ?? "").replace(/\r\n/g, "\n").split("\n")[0].trim();
  return MERGE_HEADER.test(header);
}

export function isExcludedCommit({ message, parentCount = 1 } = {}) {
  return parentCount > 1 || isMergeCommitMessage(message) || isReleaseCommitMessage(message);
}

export function validateConventionalCommit(message, { kind = "commit" } = {}) {
  const parsed = parseConventionalCommit(message);
  if (parsed.ok) return parsed;
  const label = kind === "pr-title" ? "Pull request title" : "Commit message";
  const error = new Error(formatConventionalCommitHelp(parsed.header, parsed.problems).replace("Commit message", label));
  error.parsed = parsed;
  return { ...parsed, error: error.message };
}

export function releaseLevelForCommit(parsed) {
  if (!parsed?.ok) return null;
  if (parsed.breaking) return "major";
  const releaseAs = /(?:^|\n)Release-As: (major|minor|patch)\s*(?:\n|$)/.exec(parsed.body ?? "");
  if (releaseAs) return releaseAs[1];
  if (parsed.type === "feat") return "minor";
  if (parsed.type === "fix" || parsed.type === "perf" || parsed.type === "revert") return "patch";
  return null;
}
