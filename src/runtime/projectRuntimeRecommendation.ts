import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

export type RuntimeRecommendation = {
  preferred: "browser" | "local" | "unknown";
  reasons: string[];
};

export const MAX_RUNTIME_MANIFEST_CHARACTERS = 1024 * 1024;

/** Advisory only. Project metadata never grants execution permission. */
export function recommendProjectRuntime(project: Pick<SandboxProject, "files">): RuntimeRecommendation {
  const names = new Set(project.files.map(file => file.name.replace(/^\.\//, "")));
  const manifest = project.files.find(file => file.name === "package.json");
  let packageData: { scripts?: Record<string, unknown>; workspaces?: unknown } = {};
  if (manifest?.unloaded) return { preferred: "unknown", reasons: ["Open package.json to inspect its runtime requirements."] };
  if (manifest && manifest.content.length > MAX_RUNTIME_MANIFEST_CHARACTERS)
    return { preferred: "unknown", reasons: ["package.json exceeds the runtime inspection limit."] };
  if (manifest) {
    try {
      const parsed: unknown = JSON.parse(manifest.content);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid manifest");
      packageData = parsed;
    } catch { return { preferred: "unknown", reasons: ["Fix package.json to inspect its runtime requirements."] }; }
  }
  const reasons: string[] = [];
  if (packageData.workspaces || names.has("pnpm-workspace.yaml")) reasons.push("This project declares a package workspace.");
  const scripts = packageData.scripts;
  if (scripts && typeof scripts === "object" && !Array.isArray(scripts)) {
    const commands = ["dev", "start", "server", "build", "test"].filter(name => typeof scripts[name] === "string" && !!scripts[name]);
    if (commands.length) reasons.push("Package scripts require a local process: " + commands.join(", ") + ".");
  }
  if (["Dockerfile", "compose.yaml", "docker-compose.yml"].some(name => names.has(name))) {
    reasons.push("This project includes container configuration.");
  }
  return { preferred: reasons.length ? "local" : "browser", reasons };
}
