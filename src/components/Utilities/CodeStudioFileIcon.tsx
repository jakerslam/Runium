import { FileText } from "lucide-react";

const iconFiles = import.meta.glob("../../assets/file-icons/*.svg", {
  eager: true, query: "?url", import: "default",
}) as Record<string, string>;

const extensions: Record<string, string> = {
  js: "js_official", mjs: "js_official", cjs: "js_official", jsx: "reactjs_official",
  ts: "typescript_official", mts: "typescript_official", cts: "typescript_official", tsx: "reactts_official",
  html: "html", htm: "html", css: "css3", scss: "scss", sass: "sass", less: "less",
  json: "json_official", jsonc: "json_official", md: "markdown", markdown: "markdown",
  py: "python", pyw: "python", vue: "vue", svelte: "svelte", yaml: "yaml", yml: "yaml",
  toml: "toml", xml: "xml", sql: "sql", sh: "shell", bash: "shell", zsh: "shell",
  rs: "rust", go: "go", java: "java", cs: "csharp", cpp: "cpp", cc: "cpp", h: "cpp", hpp: "cpp",
  png: "image", jpg: "image", jpeg: "image", gif: "image", svg: "image", webp: "image", ico: "image",
  mp3: "audio", wav: "audio", ogg: "audio", mp4: "video", webm: "video", mov: "video",
  pdf: "pdf", wasm: "wasm", txt: "text", nix: "config",
};
const names: Record<string, string> = {
  ".replit": "replit", "replit.nix": "replit", "package.json": "npm", "package-lock.json": "npm",
  "npm-shrinkwrap.json": "npm", "pnpm-lock.yaml": "pnpm", "pnpm-workspace.yaml": "pnpm",
  "yarn.lock": "yarn", ".yarnrc": "yarn", ".yarnrc.yml": "yarn", ".npmrc": "npm",
  "dockerfile": "docker", ".dockerignore": "docker", ".gitignore": "git", ".gitattributes": "git",
  ".gitmodules": "git", "pyproject.toml": "pythonconfig", "pipfile": "pythonconfig",
  "requirements.txt": "pythonconfig",
};

export function studioFileIconName(path: string): string | undefined {
  const parts = path.toLowerCase().split("/");
  const name = parts.at(-1) ?? "";
  if (names[name]) return names[name];
  if (parts.includes(".github") && parts.includes("workflows")) return "githubactions";
  if (/^tsconfig(\.|$)/.test(name)) return "tsconfig";
  if (/^jsconfig(\.|$)/.test(name)) return "jsconfig";
  if (/^eslint(\.|$)/.test(name)) return "eslint";
  if (/^prettier(\.|$)|^\.prettier/.test(name)) return "prettier";
  if (/^vite\.config\./.test(name)) return "vite";
  if (/^vue\.config\./.test(name)) return "vueconfig";
  if (/^svelte\.config\./.test(name)) return "svelteconfig";
  if (name.endsWith(".d.ts")) return "typescriptdef_official";
  return extensions[name.split(".").at(-1) ?? ""];
}

export function FileIcon({ name }: { name: string }) {
  const icon = studioFileIconName(name);
  const url = icon && iconFiles[`../../assets/file-icons/${icon}.svg`];
  return url
    ? <img src={url} alt="" aria-hidden="true" width={16} height={16} className="cp-studio-file-icon" />
    : <FileText aria-hidden="true" size={16} className="cp-studio-file-icon" />;
}
