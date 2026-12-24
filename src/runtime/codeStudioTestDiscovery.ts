import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

/** File discovery does not execute project code. */
export function discoverStudioTests(project: SandboxProject) {
  return project.files.filter(file => !file.content.startsWith("data:") && /(?:\.test|\.spec)\.[cm]?[jt]sx?$/i.test(file.name))
    .map(file => ({ path: file.name, fileId: file.id })).sort((a, b) => a.path.localeCompare(b.path));
}

/** Available conventions are descriptive and do not execute user source. */
export const studioTestConventions = {
  filePatterns: ["*.test.js", "*.spec.js", "*.test.ts", "*.spec.ts", "JSX/TSX and CJS/MJS/CTS/MTS equivalents"],
  registration: ["test(name, callback)", "it(name, callback)", "describe(name, callback)"],
  assertions: ["expect(value).toBe(expected)", "expect(value).toEqual(expected)", "assert.equal(actual, expected)"],
  imports: ["vitest named test helpers are provided by the browser shim"],
  limitations: ["Standalone assertions do not register tests.", "External packages and Node APIs are unavailable in the isolated test worker."],
};
