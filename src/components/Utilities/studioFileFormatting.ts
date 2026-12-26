import type { SandboxProject } from "./codePlaygroundHelpers";
import { playgroundConfig } from "./playgroundPipeline";

function formattingFileName(file: SandboxProject["files"][number], project?: SandboxProject) {
  if (!project) return file.name;
  const config = playgroundConfig(project);
  if (file.lang === "html" && config.html !== "html") return config.html === "markdown" ? "index.md" : "index.pug";
  if (file.lang === "css" && config.css !== "css") return `styles.${config.css === "stylus" ? "styl" : config.css}`;
  if (file.name === "script.js" && config.javascript !== "javascript" && config.javascript !== "coffee") return `script.${({ typescript: "ts", jsx: "jsx", tsx: "tsx" })[config.javascript]}`;
  return file.name;
}

export async function formatFileContents(files: SandboxProject["files"], projectFiles: SandboxProject["files"], project?: SandboxProject) {
  const formatting = await import("./codeStudioFormatting");
  const results = await Promise.all(files.map(async file => {
    const fileName = formattingFileName(file, project);
    if (file.content.startsWith("data:") || !formatting.formatterForFile(fileName)) return { file, formatted: file.content, error: null as string | null };
    try {
      const result = await formatting.formatCode(file.content, fileName, 0, { projectFiles });
      return { file, formatted: result.formatted, error: null as string | null };
    } catch (error) {
      return { file, formatted: file.content, error: error instanceof Error ? error.message : "Formatter failed." };
    }
  }));
  return {
    files: results.map(result => result.formatted === result.file.content ? result.file : { ...result.file, content: result.formatted }),
    changes: results.filter(result => result.formatted !== result.file.content).map(result => ({ path: result.file.name, before: result.file.content, after: result.formatted })),
    errors: results.filter(result => result.error).map(result => `${result.file.name}: ${result.error}`),
  };
}
