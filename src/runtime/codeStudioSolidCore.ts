import * as BabelNamespace from "@babel/standalone";

/** Compile Solid JSX before esbuild; React's JSX runtime cannot preserve Solid reactivity. */
export async function compileStudioSolidCore(source: string, filename: string): Promise<string> {
  const plugin = (await import("@solidjs/babel-plugin")).default;
  const namespace = BabelNamespace as unknown as { default?: typeof import("@babel/standalone"); transform?: unknown };
  const Babel = typeof namespace.transform === "function" ? BabelNamespace : namespace.default;
  if (!Babel || typeof Babel.transform !== "function") throw new Error("Babel browser compiler is unavailable.");
  try {
    const transformed = Babel.transform(source, {
      filename,
      configFile: false,
      babelrc: false,
      plugins: [
        [plugin, { generate: "dom", moduleName: "@solidjs/web" }],
        ...(/\.tsx$/i.test(filename) ? [["transform-typescript", { isTSX: true }] as [string, { isTSX: boolean }]] : []),
      ] as NonNullable<Parameters<typeof Babel.transform>[1]>["plugins"],
    });
    if (!transformed?.code) throw new Error("Solid compiler produced no output.");
    return transformed.code;
  } catch (error) {
    throw new Error(`${filename} [Solid]: ${error instanceof Error ? error.message : String(error)}`);
  }
}
