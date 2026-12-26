import { z } from "zod";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { discoverStudioTests } from "./codeStudioTestDiscovery";
import { workflowSchema, type StudioWorkflow, readWorkflows } from "./studioWorkflows";

export const TASK_FILE = "runium.tasks.json";
const taskId = z.string().regex(/^[a-zA-Z][a-zA-Z0-9 _.-]{0,63}$/);
const taskSchema = z.object({
  label: z.string().min(1).max(100).optional(),
  dependsOn: z.array(taskId).max(20).optional(),
  profile: z.enum(["development", "test", "build", "debug", "benchmark"]).optional(),
  workflow: workflowSchema,
}).strict();
const configSchema = z.object({ version: z.literal(1), tasks: z.record(taskId, taskSchema) }).strict();
export type TaskConfig = z.infer<typeof configSchema>;
export type DevelopmentTask = {
  id: string; label: string; directory: string; command: string; runtime: "browser" | "native";
  permission: string; profile?: string; workflow?: StudioWorkflow; nativeKind?: "build" | "test" | "dev" | "server";
  unavailable?: string; dependsOn?: string[];
};
type File = { name: string; content: string };
const safeDirectory = (path: string) => !path || path.split("/").every(part => /^[\w.-]+$/.test(part) && part !== "." && part !== ".." && !part.startsWith(".") && part !== "node_modules");

export function discoverTaskPackages(files: File[]) {
  return files.filter(file => /(^|\/)package\.json$/.test(file.name)).flatMap(file => {
    const directory = file.name.slice(0, -12).replace(/\/$/, "");
    if (!safeDirectory(directory)) return [];
    try {
      const manifest = JSON.parse(file.content) as { name?: unknown; scripts?: Record<string, unknown>; source?: unknown; main?: unknown };
      const scripts = Object.entries(manifest.scripts ?? {}).filter((entry): entry is [string, string] =>
        /^[\w:.-]{1,80}$/.test(entry[0]) && typeof entry[1] === "string" && entry[1].length <= 1000);
      const entry = [manifest.source, manifest.main, "src/index.ts", "src/index.tsx", "index.ts", "index.js"].flatMap(value => {
        if (typeof value !== "string" || value.startsWith("/") || value.includes("\\")) return [];
        const relative = value.replace(/^\.\//, "");
        if (!safeDirectory(relative)) return [];
        const path = directory ? directory + "/" + relative : relative;
        return file.name !== path && files.some(item => item.name === path && !item.content.startsWith("data:")) ? [path] : [];
      })[0];
      return [{ directory, name: typeof manifest.name === "string" ? manifest.name : directory || "Root package", scripts, entry }];
    } catch { return []; }
  });
}

export function readTaskConfig(files: File[]): TaskConfig {
  const file = files.find(item => item.name === TASK_FILE);
  if (!file) return { version: 1, tasks: {} };
  if (file.content.length > 128_000) throw new Error("Task configuration is too large.");
  const config = configSchema.parse(JSON.parse(file.content));
  if (Object.keys(config.tasks).length > 60) throw new Error("Too many tasks.");
  return config;
}

/** Resolve dependencies once, in order. Reject cycles before starting any operation. */
export function planDevelopmentTask(tasks: DevelopmentTask[], id: string): DevelopmentTask[] {
  const result: DevelopmentTask[] = [], visiting = new Set<string>(), done = new Set<string>();
  const visit = (key: string) => {
    if (done.has(key)) return;
    if (visiting.has(key)) throw new Error("Task dependency cycle: " + key);
    const task = tasks.find(item => item.id === key);
    if (!task) throw new Error("Unknown task: " + key);
    if (task.unavailable) throw new Error(task.unavailable);
    visiting.add(key);
    for (const dependency of task.dependsOn ?? []) visit(dependency);
    visiting.delete(key); done.add(key); result.push(task);
  };
  visit(id);
  return result;
}

export function discoverDevelopmentTasks(project: SandboxProject, native?: { scripts: Partial<Record<"build" | "test" | "dev" | "server", string>>; ready: boolean }): DevelopmentTask[] {
  const tasks: DevelopmentTask[] = [
    { id: "browser:diagnostics", label: "Check project", directory: "", command: "TypeScript and project diagnostics", runtime: "browser", permission: "Read project", workflow: { steps: [{ type: "diagnostics" }] } },
    { id: "browser:build", label: "Build preview", directory: "", command: "Runium browser build", runtime: "browser", permission: "Read project", workflow: { steps: [{ type: "build" }] } },
    { id: "browser:preview", label: "Launch preview", directory: "", command: "Build and start preview", runtime: "browser", permission: "Run browser code", workflow: { steps: [{ type: "build" }, { type: "preview" }, { type: "preview-status" }] } },
  ];
  const tests = discoverStudioTests(project);
  if (tests.length) tasks.push({ id: "browser:test", label: "Run browser tests", directory: "", command: "Runium test runner", runtime: "browser", permission: "Run browser code", workflow: { steps: [{ type: "test" }] } });
  const packages = discoverTaskPackages(project.files);
  for (const pkg of packages) {
    if (pkg.directory) {
      const scopedTests = tests.filter(test => test.path.startsWith(pkg.directory + "/") &&
        !packages.some(other => other.directory.startsWith(pkg.directory + "/") && test.path.startsWith(other.directory + "/")));
      if (scopedTests.length && scopedTests.length <= 20) tasks.push({
        id: "browser:test:" + pkg.directory, label: "Test " + pkg.name, directory: pkg.directory,
        command: "Runium browser tests", runtime: "browser", permission: "Run browser code",
        workflow: { steps: scopedTests.map(test => ({ type: "test", path: test.path })) },
      });
      if (pkg.entry) tasks.push({ id: "browser:build:" + pkg.directory, label: "Build " + pkg.name,
        directory: pkg.directory, command: "Runium browser build · " + pkg.entry, runtime: "browser", permission: "Read project",
        workflow: { steps: [{ type: "build", entry: pkg.entry }] } });
    }
    for (const [name, command] of pkg.scripts) {
      const kind = ["build", "test", "dev", "server"].includes(name) ? name as "build" | "test" | "dev" | "server" : undefined;
      const supported = !pkg.directory && kind && native?.ready && native.scripts[kind] === command;
      tasks.push({ id: "script:" + (pkg.directory ? pkg.directory + "/" : "") + name, label: (pkg.directory ? pkg.name + " · " : "") + name,
        directory: pkg.directory, command, runtime: "native", permission: "Authorized native process", ...(supported ? { nativeKind: kind } : { unavailable: pkg.directory ? "Package scoped native execution is unavailable." : "Connect a native runtime with a supported script to run this command." }) });
    }
  }
  const workflows = readWorkflows(project);
  for (const [id, workflow] of Object.entries(workflows.workflows)) tasks.push({ id: "workflow:" + id, label: id, directory: "", command: "Runium workflow", runtime: "browser", permission: "Run configured browser steps", workflow });
  for (const [id, task] of Object.entries(readTaskConfig(project.files).tasks)) tasks.push({
    id: "task:" + id, label: task.label ?? id, directory: "", command: "Runium workflow", runtime: "browser", permission: "Run configured browser steps",
    workflow: task.workflow, profile: task.profile, dependsOn: (task.dependsOn ?? []).map(key => "task:" + key),
  });
  return tasks;
}
