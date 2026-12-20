import nunjucks from "nunjucks";
import type { SandboxProject } from "./codePlaygroundHelpers";

export function compilePlaygroundNunjucks(
  source: string,
  filename: string,
  files: SandboxProject["files"],
  context: Record<string, unknown> = {},
): string {
  const fileMap = new Map(files.map(file => [file.name, file.content]));
  const loader: nunjucks.ILoader = {
    getSource(name: string) {
      const normalized = name.replace(/^\.?\//, "");
      const content = fileMap.get(normalized);
      if (content === undefined) {
        return null as unknown as nunjucks.LoaderSource;
      }
      return {
        src: content,
        path: normalized,
        noCache: true,
      };
    },
  };
  const env = new nunjucks.Environment(loader, { autoescape: true, throwOnUndefined: false });
  try {
    return env.renderString(source, context);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Nunjucks (${filename}): ${message}`);
  }
}
