import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { applyPythonArtifacts, buildPythonProjectCode, collectPythonFigures, PythonResultCollector } from "./codeStudioPython";

const project: SandboxProject = { id: "p", name: "Science", packages: [], files: [
  { id: "main", name: "main.py", lang: "js", content: "from helper import square\nprint(square(4))\nopen('out.txt','w').write(str(square(4)))" },
  { id: "helper", name: "helper.py", lang: "js", content: "def square(n): return n*n" },
] };
describe("Python project adapter", () => {
  it("collects only bounded base64 PNG outputs from notebook results", () => {
    expect(collectPythonFigures([
      { output_type: "display_data", metadata: {}, data: { "image/png": "iVBORw==" } },
      { output_type: "execute_result", execution_count: null, metadata: {}, data: { "image/png": "bad image" } },
      { output_type: "stream", name: "stdout", text: "ignored" },
    ])).toEqual(["iVBORw=="]);
  });
  it("maps scientific distribution names to importable Python modules", () => {
    const code = buildPythonProjectCode(project, "main.py", ["scikit-learn", "pillow"]);
    expect(code.split("\n").slice(0, 2)).toEqual(["import sklearn", "import PIL"]);
    expect(code).not.toContain("import scikit-learn");
    expect(code).not.toContain("import pillow");
  });
  it("supports package-relative imports and continues after a test import failure", () => {
    const temporary = mkdtempSync(join(tmpdir(), "lycium-python-test-"));
    try {
      const files = [
        ["pkg/__init__.py", ""],
        ["pkg/helper.py", "value = 42"],
        ["pkg/test_relative.py", "import unittest\nfrom .helper import value\nclass Cases(unittest.TestCase):\n def test_value(self): self.assertEqual(value, 42)"],
        ["test_broken.py", "raise ValueError('broken import')"],
      ].map(([name, content]) => ({ id: name!, name: name!, content: content!, lang: "js" as const }));
      const code = buildPythonProjectCode({ ...project, files }, "*", [], true).replace('"/tmp/lycium-code-project"', JSON.stringify(join(temporary, "project")));
      const collector = new PythonResultCollector();
      collector.add(execFileSync("python3", ["-c", code], { encoding: "utf8" }));
      expect(collector.result().tests).toEqual([
        expect.objectContaining({ name: "pkg.test_relative.Cases.test_value", passed: true }),
        expect.objectContaining({ name: "test_broken.py", passed: false, error: expect.stringContaining("broken import") }),
      ]);
    } finally { rmSync(temporary, { recursive: true, force: true }); }
  });
  it("discovers nested test files with distinct identities", () => {
    const temporary = mkdtempSync(join(tmpdir(), "lycium-python-test-"));
    try {
      const content = "import unittest\nclass Cases(unittest.TestCase):\n def test_ok(self): self.assertTrue(True)";
      const input = { ...project, files: ["tests/test_one.py", "other/test_two.py"].map(name => ({ id: name, name, lang: "js" as const, content })) };
      const code = buildPythonProjectCode(input, "*", [], true).replace('"/tmp/lycium-code-project"', JSON.stringify(join(temporary, "project")));
      const collector = new PythonResultCollector();
      collector.add(execFileSync("python3", ["-c", code], { encoding: "utf8" }));
      expect(collector.result().tests).toEqual([
        expect.objectContaining({ name: "lycium_test_module_0.Cases.test_ok", passed: true }),
        expect.objectContaining({ name: "lycium_test_module_1.Cases.test_ok", passed: true }),
      ]);
    } finally { rmSync(temporary, { recursive: true, force: true }); }
  });
  it("reports failed subtests and skips without marking their parent as passed", () => {
    const temporary = mkdtempSync(join(tmpdir(), "lycium-python-test-"));
    try {
      const input = { ...project, files: [{ id: "test", name: "test_cases.py", lang: "js" as const,
        content: "import unittest\nclass Cases(unittest.TestCase):\n def test_sub(self):\n  with self.subTest(n=1): self.assertEqual(1, 2)\n @unittest.skip('not available')\n def test_skip(self): pass" }] };
      const code = buildPythonProjectCode(input, "test_cases.py", [], true).replace('"/tmp/lycium-code-project"', JSON.stringify(join(temporary, "project")));
      const collector = new PythonResultCollector();
      collector.add(execFileSync("python3", ["-c", code], { encoding: "utf8" }));
      expect(collector.result().tests).toEqual([
        expect.objectContaining({ passed: false, skipped: true, error: "not available" }),
        expect.objectContaining({ passed: false, error: expect.stringContaining("AssertionError") }),
      ]);
    } finally { rmSync(temporary, { recursive: true, force: true }); }
  });
  it("reports individual unittest outcomes and durations", () => {
    const temporary = mkdtempSync(join(tmpdir(), "lycium-python-test-"));
    try {
      const input = { ...project, files: [{ id: "test", name: "test_math.py", lang: "js" as const,
        content: "import unittest\nclass MathTest(unittest.TestCase):\n def test_good(self): self.assertEqual(2+2, 4)\n def test_bad(self): self.assertEqual(2, 3)" }] };
      const code = buildPythonProjectCode(input, "test_math.py", [], true).replace('"/tmp/lycium-code-project"', JSON.stringify(join(temporary, "project")));
      const collector = new PythonResultCollector();
      collector.add(execFileSync("python3", ["-c", code], { encoding: "utf8" }));
      expect(collector.result().tests).toEqual([
        expect.objectContaining({ passed: false, error: expect.any(String) }),
        expect.objectContaining({ passed: true }),
      ]);
    } finally { rmSync(temporary, { recursive: true, force: true }); }
  });
  it("imports sibling modules beside a nested project entry point", () => {
    const temporary = mkdtempSync(join(tmpdir(), "lycium-python-test-"));
    try {
      const input = { ...project, files: [
        { id: "entry", name: "marketdemand/python_app/main.py", lang: "js" as const, content: "from analyzer import square\nprint(square(3))" },
        { id: "analyzer", name: "marketdemand/python_app/analyzer.py", lang: "js" as const, content: "def square(n): return n * n" },
      ] };
      const code = buildPythonProjectCode(input, "marketdemand/python_app/main.py").replace('"/tmp/lycium-code-project"', JSON.stringify(join(temporary, "project")));
      const collector = new PythonResultCollector();
      collector.add(execFileSync("python3", ["-c", code], { encoding: "utf8" }));
      expect(collector.result().stdout).toBe("9\n");
      expect(collector.result().error).toBeNull();
    } finally { rmSync(temporary, { recursive: true, force: true }); }
  });
  it("executes a multifile project and retrieves a generated artifact", () => {
    const temporary = mkdtempSync(join(tmpdir(), "lycium-python-test-"));
    try {
      const code = buildPythonProjectCode(project, "main.py").replace('"/tmp/lycium-code-project"', JSON.stringify(join(temporary, "project")));
      const output = execFileSync("python3", ["-c", code], { encoding: "utf8" });
      const collector = new PythonResultCollector(); collector.add(output);
      const result = collector.result();
      expect(result.stdout).toBe("16\n");
      expect(result.error).toBeNull();
      expect(result.artifacts.map(item => item.path)).toEqual(["out.txt"]);
      expect(applyPythonArtifacts(project, project, result.artifacts).files.find(file => file.name === "out.txt")?.content).toBe("16");
    } finally { rmSync(temporary, { recursive: true, force: true }); }
  });
  it("rejects invalid entries, packages and stale artifact overwrites", () => {
    expect(() => buildPythonProjectCode(project, "../main.py")).toThrow();
    expect(() => buildPythonProjectCode(project, "main.py", ["unknown"])).toThrow();
    const changed = { ...project, files: project.files.map(file => file.name === "main.py" ? { ...file, content: "changed" } : file) };
    expect(() => applyPythonArtifacts(changed, project, [{ path: "main.py", base64: "YQ==" }])).toThrow(/changed/);
    expect(() => applyPythonArtifacts(project, project, [{ path: "../bad", base64: "YQ==" }])).toThrow();
  });
});
