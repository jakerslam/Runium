export interface ReleaseCommit {
  sha: string;
  parentCount: number;
  message: string;
  parsed?: {
    ok: boolean;
    type?: string;
    scope?: string;
    description?: string;
    breaking?: boolean;
  };
  level?: "major" | "minor" | "patch" | null;
}

export interface ReleasePlan {
  action: "baseline" | "none" | "release" | "resume";
  currentVersion: string;
  nextVersion: string;
  level: "major" | "minor" | "patch" | null;
  reason: string;
  commits: ReleaseCommit[];
}

export function parseSemver(version: string): { major: number; minor: number; patch: number; raw: string };
export function compareSemver(left: string, right: string): number;
export function bumpVersion(version: string, level: string): string;
export function highestLevel(levels: Array<string | null | undefined>): "major" | "minor" | "patch" | null;
export function classifyReleaseCommits(commits: ReleaseCommit[]): ReleaseCommit[];
export function planRelease(input: {
  currentVersion: string;
  latestTagVersion: string | null;
  commits: ReleaseCommit[];
  forceLevel?: string | null;
}): ReleasePlan;
export function renderChangelogSection(version: string, commits: ReleaseCommit[], date?: string): string;
export function upsertChangelog(existing: string, section: string): string;
export function writePackageVersion(packagePath: string, version: string): void;
export function expandCommitsForRelease(commits: ReleaseCommit[]): ReleaseCommit[];
export function latestStableTag(tags: string[]): string | null;
export function collectReleasePlan(options?: { forceLevel?: string | null; cwd?: string }): ReleasePlan & { latestTag: string | null };
