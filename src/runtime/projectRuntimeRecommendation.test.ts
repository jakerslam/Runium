import { describe, expect, it } from "vitest";
import { recommendProjectRuntime } from "./projectRuntimeRecommendation";

const file = (name: string, content = "") => ({ id: name, name, content, lang: "js" as const });
describe("runtime recommendations", () => {
  it("keeps ordinary browser projects on the browser runtime", () => {
    expect(recommendProjectRuntime({ files: [file("index.html", "<h1>Hello</h1>"), file("script.js")] }))
      .toEqual({ preferred: "browser", reasons: [] });
  });
  it("explains local recommendations using authored configuration", () => {
    const result = recommendProjectRuntime({ files: [file("package.json", '{"workspaces":["packages/*"],"scripts":{"dev":"vite","test":"vitest"}}')] });
    expect(result.preferred).toBe("local");
    expect(result.reasons).toHaveLength(2);
    expect(result.reasons[1]).toContain("dev, test");
  });
  it("does not treat malformed manifests or dependencies alone as a reason to run processes", () => {
    expect(recommendProjectRuntime({ files: [file("package.json", "{")] }).preferred).toBe("browser");
    expect(recommendProjectRuntime({ files: [file("package.json", '{"dependencies":{"react":"19"}}')] }).preferred).toBe("browser");
  });
  it("never parses unloaded source", () => {
    expect(recommendProjectRuntime({ files: [{ ...file("package.json", '{"scripts":{"dev":"vite"}}'), unloaded: true }] }).preferred).toBe("browser");
  });
});
