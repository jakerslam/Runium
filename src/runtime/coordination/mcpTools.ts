import { z } from "zod";
import type { CoordinationProvider, DevelopmentTask } from "./model";
import { detectScopeOverlaps, evaluateMergeReadiness } from "./overlap";

export type CoordinationPermission = "read" | "scope" | "claim";

export interface CoordinationToolContext {
  provider: CoordinationProvider;
  permissions: ReadonlySet<CoordinationPermission>;
}

/**
 * Narrowly scoped coordination tool definitions using the same Zod convention as mcp/registry.mjs.
 * Coordination permissions NEVER implicitly grant source editing, Git push, or native execution.
 */
export const coordinationToolSchemas = {
  list_tasks: z.object({}).strict(),
  get_task: z.object({ id: z.string().min(1).max(200) }).strict(),
  check_scope_overlap: z.object({
    files: z.array(z.string().min(1).max(500)).max(100),
    directories: z.array(z.string().min(1).max(500)).max(50).optional(),
    excludeTaskId: z.string().min(1).max(200).optional(),
  }).strict(),
  check_branch_status: z.object({}).strict(),
  get_merge_readiness: z.object({
    pullRequestNumber: z.number().int().positive().optional(),
  }).strict(),
} as const;

export type CoordinationToolName = keyof typeof coordinationToolSchemas;

export async function invokeCoordinationTool(
  name: CoordinationToolName,
  rawInput: unknown,
  context: CoordinationToolContext,
): Promise<unknown> {
  if (!context.permissions.has("read")) {
    throw new Error("Permission denied: coordination read access is required.");
  }

  const schema = coordinationToolSchemas[name];
  const args = schema.parse(rawInput);
  const snapshot = await context.provider.loadSnapshot();

  switch (name) {
    case "list_tasks":
      return {
        mode: snapshot.mode,
        authoritative: snapshot.authoritative,
        claimingGuarantee: snapshot.claimingGuarantee,
        fetchedAt: snapshot.fetchedAt,
        tasks: snapshot.tasks.map(t => ({
          id: t.id,
          title: t.title,
          status: t.status,
          priority: t.priority,
          assignee: t.assignee?.displayName,
          workingBranch: t.workingBranch,
          pullRequestNumber: t.pullRequestNumber,
          blockerCount: t.blockers.filter(b => !b.resolved).length,
        })),
      };

    case "get_task": {
      const { id } = args as z.infer<typeof coordinationToolSchemas.get_task>;
      const task = snapshot.tasks.find(t => t.id === id);
      if (!task) throw new Error(`Task not found: ${id}`);
      return {
        mode: snapshot.mode,
        claimingGuarantee: snapshot.claimingGuarantee,
        task,
      };
    }

    case "check_scope_overlap": {
      const { files, directories, excludeTaskId } = args as z.infer<typeof coordinationToolSchemas.check_scope_overlap>;
      const candidate: DevelopmentTask = {
        id: "__candidate__",
        projectId: snapshot.repository ?? "local",
        title: "Proposed scope",
        description: "",
        status: "in_progress",
        priority: "medium",
        intendedScope: { files, directories: directories ?? [], domains: [], excluded: [] },
        dependencies: [],
        acceptanceCriteria: [],
        blockers: [],
        source: snapshot.mode,
        revision: 0,
        createdAt: snapshot.fetchedAt,
        updatedAt: snapshot.fetchedAt,
      };
      const existing = excludeTaskId ? snapshot.tasks.filter(t => t.id !== excludeTaskId) : snapshot.tasks;
      const overlaps = detectScopeOverlaps([candidate, ...existing]).filter(o => o.taskIds.includes("__candidate__"));
      return {
        mode: snapshot.mode,
        claimingGuarantee: snapshot.claimingGuarantee,
        overlapCount: overlaps.length,
        overlaps,
      };
    }

    case "check_branch_status":
      return {
        mode: snapshot.mode,
        fetchedAt: snapshot.fetchedAt,
        branches: snapshot.branches,
      };

    case "get_merge_readiness": {
      const { pullRequestNumber } = args as z.infer<typeof coordinationToolSchemas.get_merge_readiness>;
      const candidates = pullRequestNumber
        ? snapshot.mergeCandidates.filter(c => c.pullRequestNumber === pullRequestNumber)
        : snapshot.mergeCandidates;
      return {
        mode: snapshot.mode,
        authoritative: snapshot.authoritative,
        fetchedAt: snapshot.fetchedAt,
        candidates: candidates.map(c => ({
          pullRequestNumber: c.pullRequestNumber,
          title: c.title,
          headBranch: c.headBranch,
          baseBranch: c.baseBranch,
          readiness: evaluateMergeReadiness(c),
        })),
      };
    }
  }
}
