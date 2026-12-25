export const COMMIT_TYPES: string[];

export interface ConventionalCommitResult {
  ok: boolean;
  header: string;
  type?: string;
  scope?: string;
  description?: string;
  breaking?: boolean;
  body?: string;
  problems: string[];
  error?: string;
}

export function formatConventionalCommitHelp(received: string, problems: string[]): string;
export function parseConventionalCommit(message: string): ConventionalCommitResult;
export function isReleaseCommitMessage(message: string): boolean;
export function isMergeCommitMessage(message: string): boolean;
export function isExcludedCommit(commit?: { message?: string; parentCount?: number }): boolean;
export function validateConventionalCommit(message: string, options?: { kind?: "commit" | "pr-title" }): ConventionalCommitResult;
export function releaseLevelForCommit(parsed: ConventionalCommitResult): "major" | "minor" | "patch" | null;
