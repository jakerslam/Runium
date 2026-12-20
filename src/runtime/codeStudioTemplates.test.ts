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
      source.files.push(
        { id: "env", name: ".env.local", lang: "text", content: "TOKEN=private" },
        { id: "example", name: ".env.example", lang: "text", content: "TOKEN=replace-me" },
        { id: "npmrc", name: ".npmrc", lang: "text", content: "//registry.example/:_authToken=private" },
        { id: "git", name: ".git/config", lang: "text", content: "credential.helper=private" },
      );
      const tpl = createTemplateFromProject(source, "Preact Starter", "Minimal Preact template");
      expect(tpl.name).toBe("Preact Starter");
      expect(tpl.project.files.map(file => file.name)).toContain(".env.example");
      expect(tpl.project.files.map(file => file.name)).not.toContain(".env.local");
      expect(tpl.project.files.map(file => file.name)).not.toContain(".npmrc");
      expect(tpl.project.files.map(file => file.name)).not.toContain(".git/config");

      const copy = instantiateProjectFromTemplate(tpl, "My App");
      copy.files[0]!.content = "<h1>Modified</h1>";
      expect(tpl.project.files[0]!.content).not.toBe("<h1>Modified</h1>");
      expect(copy.packages).toEqual(["preact@10.25.4"]);

      const legacy = { ...tpl, project: { ...source, remoteCredential: "private" } } as typeof tpl;
      const fromLegacy = instantiateProjectFromTemplate(legacy, "Legacy Copy");
      expect("remoteCredential" in fromLegacy).toBe(false);
      expect(fromLegacy.files.some(file => file.name === ".env.local")).toBe(false);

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
