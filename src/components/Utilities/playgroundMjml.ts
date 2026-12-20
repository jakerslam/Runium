import mjml2html from "mjml-browser";

export async function compilePlaygroundMjml(source: string, filename: string): Promise<string> {
  const result = await mjml2html(source, {
    filePath: filename,
    validationLevel: "soft",
    minify: false,
  });
  const errors = result.errors ?? [];
  if (errors.length > 0 && !result.html) {
    const first = errors[0];
    throw new Error(`MJML (${filename}:${first.line ?? 1}): ${first.message}`);
  }
  return result.html;
}
