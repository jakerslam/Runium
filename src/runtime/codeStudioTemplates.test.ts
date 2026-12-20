import { describe, expect, it } from "vitest";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";
import {
  createTemplateFromProject,
  deleteCustomTemplate,
  duplicateCustomTemplate,
  instantiateProjectFromTemplate,
  updateCustomTemplate,
} from "./codeStudioTemplates";

describe("custom project templates", () => {
  it("creates, updates, duplicates, instantiates independently, and deletes templates", () => {
    const store = new Map<string, string>();
    (globalThis as unknown as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    try {
      const source = makeProject("Starter", "blank");
      source.packages = ["preact@10.25.4"];
      const tpl = createTemplateFromProject(source, "Preact Starter", "Minimal Preact template");
      expect(tpl.name).toBe("Preact Starter");

      const copy = instantiateProjectFromTemplate(tpl, "My App");
      copy.files[0]!.content = "<h1>Modified</h1>";
      expect(tpl.project.files[0]!.content).not.toBe("<h1>Modified</h1>");
      expect(copy.packages).toEqual(["preact@10.25.4"]);

      const updated = updateCustomTemplate(tpl.id, { name: "Preact v2" });
      expect(updated[0]?.name).toBe("Preact v2");

      const duped = duplicateCustomTemplate(tpl.id);
      expect(duped).toHaveLength(2);

      const remaining = deleteCustomTemplate(tpl.id);
      expect(remaining).toHaveLength(1);
    } finally {
      delete (globalThis as unknown as { localStorage?: unknown }).localStorage;
    }
  });
});
