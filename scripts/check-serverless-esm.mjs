import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import assert from "node:assert/strict";

// Emit the local TypeScript module graph as Node ESM. This catches missing
// explicit .js extensions and runtime imports that browser tests can mask.
const root = process.cwd();
const temp = fs.mkdtempSync(path.join(root, ".runium-esm-check-"));
const emitted = new Set();
function emit(file) {
  file = path.resolve(file);
  if (emitted.has(file)) return;
  emitted.add(file);
  const relative = path.relative(root, file);
  const output = path.join(temp, relative.replace(/\.ts$/, ".js"));
  const source = fs.readFileSync(file, "utf8");
  const code = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022
  }, fileName: file }).outputText;
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, code);
  const parsed = ts.createSourceFile(file + ".js", code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  for (const statement of parsed.statements) {
    if (!(ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) || !statement.moduleSpecifier || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
    const spec = statement.moduleSpecifier.text;
    if (!spec.startsWith(".")) continue;
    assert.ok(spec.endsWith(".js"), `Node ESM requires an explicit extension: ${file} -> ${spec}`);
    const target = path.resolve(path.dirname(file), spec.replace(/\.js$/, ".ts"));
    assert.ok(fs.existsSync(target), `Missing local module: ${target}`);
    emit(target);
  }
}
try {
  for (const route of ["feedback", "git", "vibe"]) emit(path.join(root, "api", route + ".ts"));
  for (const route of ["feedback", "git", "vibe"]) {
    const module = await import(pathToFileURL(path.join(temp, "api", route + ".js")).href);
    assert.equal(typeof module.default, "function", `Missing handler for ${route}`);
  }
  console.log(`Loaded 3 serverless handlers and ${emitted.size} local modules with Node ESM.`);
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
