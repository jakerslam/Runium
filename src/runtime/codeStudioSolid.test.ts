import { expect, it } from "vitest";
import { compileStudioSolid } from "./codeStudioSolid";

it("uses the Solid DOM compiler instead of React JSX for reactive expressions", async () => {
  const output = await compileStudioSolid('import { createSignal } from "solid-js"; export function Counter() { const [count] = createSignal(0); return <button>{count()}</button>; }', "Counter.tsx");
  expect(output).toContain("@solidjs/web");
  expect(output).not.toContain("react/jsx-runtime");
  expect(output).toContain("_$insert");
});
