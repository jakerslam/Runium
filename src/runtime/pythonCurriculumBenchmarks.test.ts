import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { buildPythonCurriculumBenchmarkProgram, PYTHON_CURRICULUM_BENCHMARKS } from "./pythonCurriculumBenchmarks";

describe("Python curriculum benchmark corpus", () => {
  it("contains 150 unique deterministic contracts across 15 skill families", () => {
    expect(PYTHON_CURRICULUM_BENCHMARKS).toHaveLength(150);
    expect(new Set(PYTHON_CURRICULUM_BENCHMARKS.map(item => item.id)).size).toBe(150);
    const counts = new Map<string, number>();
    for (const item of PYTHON_CURRICULUM_BENCHMARKS) counts.set(item.topic, (counts.get(item.topic) ?? 0) + 1);
    expect([...counts.values()]).toEqual(Array.from({ length: 15 }, () => 10));
  });

  it("accepts two correct solutions and rejects one incorrect solution for each case", () => {
    const output = execFileSync("python3", ["-c", buildPythonCurriculumBenchmarkProgram()], { encoding: "utf8" });
    expect(output).toContain("python-curriculum-benchmarks: 150 cases, 450 solutions checked");
  });
});
