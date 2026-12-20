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
  };
  const next = [copy, ...list];
  saveCustomTemplates(next);
  return next;
}

export function deleteCustomTemplate(id: string): CustomTemplate[] {
  const next = loadCustomTemplates().filter(t => t.id !== id);
  saveCustomTemplates(next);
  return next;
}
