import { describe, expect, it } from "vitest";
import { APPLICATION_STARTERS } from "./applicationStarters";
import { makeProject, PRESETS } from "./codePlaygroundHelpers";

describe("application starters", () => {
  for (const [key, starter] of Object.entries(APPLICATION_STARTERS)) {
    it(`creates an editable, independent ${starter.label} project`, () => {
      expect(PRESETS[key]).toEqual(starter);
      const project = makeProject("Example", key);
      const other = makeProject("Example", key);
      expect(project.id).not.toBe(other.id);
      expect(project.files.map(file => file.name)).toEqual(["index.html", "styles.css", "script.js"]);
      expect(project.files.map(file => file.content)).toEqual([starter.html, starter.css, starter.js]);
      expect(starter.html).toContain("<main>");
      expect(starter.css).toContain("focus-visible");
      expect(() => new Function(starter.js)).not.toThrow();
    });
  }
});
