import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

export interface CustomTemplate {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
  project: SandboxProject;
}

const STORAGE_KEY = "lycium.code-studio.custom-templates.v1";

function isPrivateTemplateFile(path: string): boolean {
  const parts = path.replaceAll("\\", "/").split("/");
  const name = parts.at(-1)?.toLowerCase() ?? "";
  return parts.some(part => part.toLowerCase() === ".git" || part.toLowerCase() === ".ssh") ||
    (name.startsWith(".env") && name !== ".env.example") ||
    [".npmrc", ".git-credentials", "id_rsa", "id_ed25519"].includes(name);
}

function sanitizeTemplateProject(project: SandboxProject, name: string): SandboxProject {
  const clone = structuredClone(project);
  return {
    id: crypto.randomUUID(),
    name,
    files: clone.files.filter(file => !isPrivateTemplateFile(file.name)),
    packages: clone.packages,
    ...(clone.folders ? { folders: clone.folders } : {}),
    ...(clone.entryFile ? { entryFile: clone.entryFile } : {}),
    ...(clone.previewDocument ? { previewDocument: clone.previewDocument } : {}),
    ...(clone.tailwind !== undefined ? { tailwind: clone.tailwind } : {}),
    ...(clone.tailwindMode !== undefined ? { tailwindMode: clone.tailwindMode } : {}),
    ...(clone.playground ? { playground: clone.playground } : {}),
    ...(clone.browserPackageLock ? { browserPackageLock: clone.browserPackageLock } : {}),
    ...(clone.browserTypeFiles ? { browserTypeFiles: clone.browserTypeFiles } : {}),
  };
}

export function loadCustomTemplates(): CustomTemplate[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(raw) ? (raw as CustomTemplate[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomTemplates(templates: CustomTemplate[]): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(templates));
}

export function createTemplateFromProject(project: SandboxProject, name: string, description = ""): CustomTemplate {
  const now = Date.now();
  const template: CustomTemplate = {
    id: crypto.randomUUID(),
    name: name.trim() || project.name,
    description: description.trim(),
    createdAt: now,
    updatedAt: now,
    project: sanitizeTemplateProject(project, name.trim() || project.name),
  };
  const next = [template, ...loadCustomTemplates()];
  saveCustomTemplates(next);
  return template;
}

export function instantiateProjectFromTemplate(template: CustomTemplate, projectName?: string): SandboxProject {
  const clone = sanitizeTemplateProject(template.project, projectName?.trim() || `${template.name} Copy`);
  return {
    ...clone,
    files: clone.files.map(file => ({ ...file, id: crypto.randomUUID() })),
  };
}

export function updateCustomTemplate(id: string, patch: { name?: string; description?: string }): CustomTemplate[] {
  const next = loadCustomTemplates().map(t =>
    t.id === id
      ? { ...t, ...(patch.name !== undefined ? { name: patch.name.trim() || t.name } : {}), ...(patch.description !== undefined ? { description: patch.description.trim() } : {}), updatedAt: Date.now() }
      : t,
  );
  saveCustomTemplates(next);
  return next;
}

export function duplicateCustomTemplate(id: string): CustomTemplate[] {
  const list = loadCustomTemplates();
  const source = list.find(t => t.id === id);
  if (!source) return list;
  const now = Date.now();
  const copy: CustomTemplate = {
    ...structuredClone(source),
    id: crypto.randomUUID(),
    name: `${source.name} Copy`,
    createdAt: now,
    updatedAt: now,
    project: sanitizeTemplateProject(source.project, `${source.name} Copy`),
  };
  const next = [copy, ...list];
  saveCustomTemplates(next);
  return next;
}

export function updateCustomTemplateProject(id: string, source: SandboxProject): CustomTemplate[] {
  const next = loadCustomTemplates().map(template => template.id === id
    ? { ...template, project: sanitizeTemplateProject(source, template.name), updatedAt: Date.now() }
    : template);
  saveCustomTemplates(next);
  return next;
}

export function serializeCustomTemplates(templates = loadCustomTemplates()): string {
  return JSON.stringify({ format: "runium-custom-templates", version: 1, templates }, null, 2);
}

export function importCustomTemplates(json: string): CustomTemplate[] {
  const parsed: unknown = JSON.parse(json);
  const rows = Array.isArray(parsed) ? parsed : parsed && typeof parsed === "object" && "templates" in parsed ? (parsed as { templates?: unknown }).templates : null;
  if (!Array.isArray(rows)) throw new Error("This file does not contain a Runium template list.");
  const now = Date.now();
  const imported = rows.map((row: unknown) => {
    if (!row || typeof row !== "object") throw new Error("A custom template record is invalid.");
    const candidate = row as Partial<CustomTemplate>;
    const project = candidate.project as SandboxProject | undefined;
    if (typeof candidate.name !== "string" || !project || !Array.isArray(project.files) || !Array.isArray(project.packages) ||
      project.files.some(file => !file || typeof file.name !== "string" || typeof file.content !== "string" || !["html", "css", "js"].includes(file.lang))) {
      throw new Error("A custom template is missing valid project files or package settings.");
    }
    const name = candidate.name.trim().slice(0, 100);
    if (!name) throw new Error("A custom template name cannot be empty.");
    return {
      id: crypto.randomUUID(), name,
      description: typeof candidate.description === "string" ? candidate.description.slice(0, 500) : "",
      createdAt: now, updatedAt: now,
      project: sanitizeTemplateProject(project, name),
    } satisfies CustomTemplate;
  });
  const next = [...imported, ...loadCustomTemplates()];
  saveCustomTemplates(next);
  return next;
}

export function deleteCustomTemplate(id: string): CustomTemplate[] {
  const next = loadCustomTemplates().filter(t => t.id !== id);
  saveCustomTemplates(next);
  return next;
}
