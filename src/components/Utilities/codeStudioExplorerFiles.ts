export type ExplorerFileSection = "project" | "packages" | "config";

const packageNames = new Set([
  "node_modules", ".pythonlibs", ".upm", ".venv", "venv", "vendor",
  "package.json", "package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml",
  "pnpm-workspace.yaml", "yarn.lock", "bun.lock", "bun.lockb", ".npmrc", ".yarnrc",
  ".yarnrc.yml", "requirements.txt", "pipfile", "pipfile.lock", "poetry.lock",
  "uv.lock", "pyproject.toml", "cargo.toml", "cargo.lock", "go.mod", "go.sum",
  "gemfile", "gemfile.lock", "composer.json", "composer.lock",
]);

export function explorerFileSection(rootName: string): ExplorerFileSection {
  const name = rootName.toLowerCase();
  if (packageNames.has(name) || /^requirements[-.].*\.txt$/.test(name)) return "packages";
  if (name === ".replit" || name === "replit.nix" || name.startsWith(".") ||
      /^(tsconfig|jsconfig)(\.|$)/.test(name) ||
      /(^|\.)(config|conf)\./.test(name) ||
      /^(dockerfile|compose\.ya?ml|docker-compose\.ya?ml|makefile)$/.test(name)) return "config";
  return "project";
}

export function isHiddenExplorerPath(path: string): boolean {
  return path.split("/").some(part => part.startsWith("."));
}
