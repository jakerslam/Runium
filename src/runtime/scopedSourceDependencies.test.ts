import { expect, it } from "vitest";
import { resolveScopedImport, scopedRelativeImports } from "./scopedSourceDependencies";

it("resolves imports after TypeScript generic arrow functions", () => {
  expect(scopedRelativeImports('import { x } from "./x"; const identity = <T>(value: T) => value;', "src/a.ts")).toEqual(["./x"]);
});

it("follows static imports and re-exports without executing source", () => {
  expect(scopedRelativeImports('import type { A } from "./types"; export { x } from "../x.js"; import(name);', "src/a.ts"))
    .toEqual(["./types", "../x.js"]);
  const paths = new Set(["src/types.ts", "x.ts", "src/nested/index.tsx"]);
  expect(resolveScopedImport("src/a.ts", "./types", paths)).toBe("src/types.ts");
  expect(resolveScopedImport("src/a.ts", "../x.js", paths)).toBe("x.ts");
  expect(resolveScopedImport("src/a.ts", "./nested", paths)).toBe("src/nested/index.tsx");
  expect(resolveScopedImport("src/a.ts", "../../outside", paths)).toBeUndefined();
  expect(scopedRelativeImports("invalid {{{", "src/a.ts")).toEqual([]);
});
