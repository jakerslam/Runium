export const feedbackCategories = ["bug", "suggestion", "general"] as const;
export type FeedbackCategory = typeof feedbackCategories[number];
export const feedbackViews = ["Simple Dev", "Pro Dev", "Vibe Code", "Visual Dev", "Projects", "Workspace"] as const;
export type FeedbackView = typeof feedbackViews[number];
export const feedbackErrorCodes = ["window-error", "unhandled-rejection"] as const;
export type FeedbackErrorCode = typeof feedbackErrorCodes[number];

export interface FeedbackDiagnostics {
  version: string;
  view: FeedbackView;
  browser: string;
  os: string;
  viewport: string;
  errors: FeedbackErrorCode[];
}
export interface FeedbackSubmission {
  category: FeedbackCategory;
  description: string;
  email?: string;
  diagnostics?: FeedbackDiagnostics;
  reproduction?: string;
  expected?: string;
  actual?: string;
  screenshot?: { mime: "image/png" | "image/jpeg"; base64: string };
  context?: { version: string; view: FeedbackView };
}

const member = <T extends string>(values: readonly T[], value: unknown): value is T =>
  typeof value === "string" && values.includes(value as T);

export function validateFeedback(value: unknown): FeedbackSubmission | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (!member(feedbackCategories, input.category) || typeof input.description !== "string") return null;
  const description = input.description.trim();
  if (description.length < 3 || description.length > 4000) return null;
  if (input.email !== undefined && (typeof input.email !== "string" || input.email.length > 254 ||
    (input.email !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)))) return null;
  let diagnostics: FeedbackDiagnostics | undefined;
  if (input.diagnostics !== undefined) {
    if (!input.diagnostics || typeof input.diagnostics !== "object") return null;
    const d = input.diagnostics as Record<string, unknown>;
    const view = d.view === "Advanced Dev" ? "Pro Dev" : d.view;
    if (typeof d.version !== "string" || !/^[a-zA-Z0-9.+_-]{1,40}$/.test(d.version) ||
      !member(feedbackViews, view) || !member(["Chrome", "Firefox", "Safari", "Edge", "Other"] as const, d.browser) ||
      !member(["Windows", "macOS", "Linux", "Android", "iOS", "Other"] as const, d.os) ||
      typeof d.viewport !== "string" || !/^\d{1,5}x\d{1,5}$/.test(d.viewport) ||
      !Array.isArray(d.errors) || d.errors.length > feedbackErrorCodes.length ||
      !d.errors.every(code => member(feedbackErrorCodes, code))) return null;
    diagnostics = { version: d.version, view, browser: d.browser, os: d.os, viewport: d.viewport, errors: d.errors as FeedbackErrorCode[] };
  }
  const details: Pick<FeedbackSubmission, "reproduction" | "expected" | "actual"> = {};
  for (const key of ["reproduction", "expected", "actual"] as const) {
    const value = input[key];
    if (value !== undefined) {
      if (typeof value !== "string" || value.length > 2000) return null;
      if (value.trim()) details[key] = value.trim();
    }
  }
  let screenshot: FeedbackSubmission["screenshot"];
  if (input.screenshot !== undefined) {
    if (!input.screenshot || typeof input.screenshot !== "object") return null;
    const s = input.screenshot as Record<string, unknown>;
    if (!member(["image/png", "image/jpeg"] as const, s.mime) || typeof s.base64 !== "string" ||
      s.base64.length > 1_400_000 || s.base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(s.base64)) return null;
    const prefix = s.mime === "image/png" ? "iVBORw0KGgo" : "/9j/";
    if (!s.base64.startsWith(prefix)) return null;
    screenshot = { mime: s.mime, base64: s.base64 };
  }
  let context: FeedbackSubmission["context"];
  if (input.context !== undefined) {
    if (!input.context || typeof input.context !== "object") return null;
    const c = input.context as Record<string, unknown>;
    if (typeof c.version !== "string" || !/^[a-zA-Z0-9.+_-]{1,40}$/.test(c.version) || !member(feedbackViews, c.view)) return null;
    context = { version: c.version, view: c.view };
  }
  return { category: input.category, description, ...details, ...(context ? { context } : {}), ...(screenshot ? { screenshot } : {}), ...(typeof input.email === "string" && input.email ? { email: input.email } : {}), ...(diagnostics ? { diagnostics } : {}) };
}

export function describeBrowser(agent: string): Pick<FeedbackDiagnostics, "browser" | "os"> {
  const browser = /Edg\//.test(agent) ? "Edge" : /Firefox\//.test(agent) ? "Firefox" : /Chrome\//.test(agent) ? "Chrome" : /Safari\//.test(agent) ? "Safari" : "Other";
  const os = /Android/.test(agent) ? "Android" : /iPhone|iPad|iPod/.test(agent) ? "iOS" : /Windows/.test(agent) ? "Windows" : /Mac OS/.test(agent) ? "macOS" : /Linux/.test(agent) ? "Linux" : "Other";
  return { browser, os };
}
