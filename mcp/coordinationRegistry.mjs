import { z } from "zod";

const readModes = ["read", "review", "edit", "development"];
const scopeModes = ["review", "edit", "development"];
const claimModes = ["development"];

/** Home / local coordination tools (browser-local provider; GitHub snapshot is read-only). */
export const coordinationRegistry = {
  coordination_list_tasks: {
    description: "List development coordination tasks for the paired project (local tasks and advisory metadata).",
    modes: readModes,
    schema: z.object({}).strict(),
    coordinationTool: "list_tasks",
    permissions: ["read"],
  },
  coordination_get_task: {
    description: "Read one coordination task by id.",
    modes: readModes,
    schema: z.object({ id: z.string().min(1).max(200) }).strict(),
    coordinationTool: "get_task",
    permissions: ["read"],
  },
  coordination_check_scope_overlap: {
    description: "Check proposed files/directories against active task scopes before starting work.",
    modes: readModes,
    schema: z
      .object({
        files: z.array(z.string().min(1).max(500)).max(100),
        directories: z.array(z.string().min(1).max(500)).max(50).optional(),
        excludeTaskId: z.string().min(1).max(200).optional(),
      })
      .strict(),
    coordinationTool: "check_scope_overlap",
    permissions: ["read"],
  },
  coordination_github_snapshot: {
    description: "Load a read-only GitHub coordination snapshot for owner/repo via the browser (no token unless user configured elsewhere).",
    modes: readModes,
    schema: z.object({ repository: z.string().min(3).max(200) }).strict(),
    githubSnapshot: true,
  },
  coordination_check_branch_status: {
    description: "List cached branch freshness records from the coordination snapshot.",
    modes: readModes,
    schema: z.object({}).strict(),
    coordinationTool: "check_branch_status",
    permissions: ["read"],
  },
  coordination_get_merge_readiness: {
    description: "Evaluate merge readiness for open pull requests in the coordination snapshot.",
    modes: readModes,
    schema: z.object({ pullRequestNumber: z.number().int().positive().optional() }).strict(),
    coordinationTool: "get_merge_readiness",
    permissions: ["read"],
  },
  coordination_claim_task: {
    description: "Claim a local coordination task with an explicit actor identity (advisory unless serialized backend).",
    modes: claimModes,
    schema: z
      .object({
        id: z.string().min(1).max(200),
        expectedRevision: z.number().int().positive(),
        actor: z
          .object({
            id: z.string().min(1).max(120),
            displayName: z.string().min(1).max(120),
            kind: z.enum(["human", "codex", "claude", "gemini", "agent"]),
            sessionId: z.string().min(1).max(120).optional(),
          })
          .strict(),
        workingBranch: z.string().min(1).max(200).optional(),
      })
      .strict(),
    coordinationTool: "claim_task",
    permissions: ["read", "claim"],
  },
  coordination_release_task: {
    description: "Release a claimed local coordination task.",
    modes: claimModes,
    schema: z
      .object({
        id: z.string().min(1).max(200),
        expectedRevision: z.number().int().positive(),
      })
      .strict(),
    coordinationTool: "release_task",
    permissions: ["read", "claim"],
  },
  coordination_update_scope: {
    description: "Update declared scope on a local coordination task.",
    modes: scopeModes,
    schema: z
      .object({
        id: z.string().min(1).max(200),
        expectedRevision: z.number().int().positive(),
        files: z.array(z.string().min(1).max(500)).max(100),
        directories: z.array(z.string().min(1).max(500)).max(50).optional(),
        excluded: z.array(z.string().min(1).max(500)).max(50).optional(),
      })
      .strict(),
    coordinationTool: "update_scope",
    permissions: ["read", "scope"],
  },
};