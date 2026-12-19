import { mkdir, readdir, readFile, writeFile, copyFile } from "node:fs/promises";
import { build } from "esbuild";
await mkdir("public/code-studio", { recursive: true });
const dir = "node_modules/typescript/lib";
const names = (await readdir(dir)).filter(n => /^lib\..+\.d\.ts$/.test(n)).sort();
const libraries = Object.fromEntries(await Promise.all(names.map(async n => [n, await readFile(dir + "/" + n, "utf8")])));
await writeFile("public/code-studio/typescript-libs.json", JSON.stringify({ version: JSON.parse(await readFile("node_modules/typescript/package.json", "utf8")).version, libraries }));
await build({ entryPoints: ["src/components/Utilities/codeStudioTypecheck.worker.ts"], outfile: "public/code-studio/typecheck-worker.js", bundle: true, format: "iife", platform: "browser", target: "es2022", minify: true });
await copyFile("node_modules/lightningcss-wasm/lightningcss_node.wasm", "public/code-studio/lightningcss.wasm");
