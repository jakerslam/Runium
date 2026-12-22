import { describe, expect, it } from "vitest";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";
import {
  createTemplateFromProject,
  deleteCustomTemplate,
  duplicateCustomTemplate,
  instantiateProjectFromTemplate,
  updateCustomTemplate,
  updateCustomTemplateProject,
  importCustomTemplates,
  serializeCustomTemplates,
} from "./codeStudioTemplates";

describe("custom project templates", () => {
  it("starts vanilla HTML projects with the requested document and matching asset filenames", () => {
    const project = makeProject("Vanilla starter", "vanilla");
    expect(project.files.map(file => file.name)).toEqual(["index.html", "style.css", "script.js"]);
    expect(project.files[0]?.content).toBe(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>My Project</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>

  <script src="script.js"></script>
</body>
</html>`);
    expect(project.files[1]?.content).toBe("");
    expect(project.files[2]?.content).toBe("");
  });

  it("keeps website essentials optional in a separate deployable website starter", () => {
    const project = makeProject("New site", "website");
    const files = new Map(project.files.map(file => [file.name, file.content]));
    expect([...files.keys()]).toEqual(["index.html", "style.css", "script.js", "public/favicon.svg", "public/robots.txt", "public/manifest.webmanifest", "404.html"]);
    expect(files.get("index.html")).toContain('<link rel="manifest" href="./manifest.webmanifest">');
    expect(files.get("index.html")).toContain('<link rel="icon" href="./favicon.svg"');
    expect(files.get("public/robots.txt")).toContain("User-agent: *");
    expect(() => JSON.parse(files.get("public/manifest.webmanifest")!)).not.toThrow();
    expect(files.has("sitemap.xml")).toBe(false);
    expect(makeProject("Blank project", "blank").files.map(file => file.name)).toEqual(["index.html", "styles.css", "script.js"]);
  });

  it("creates, updates, duplicates, instantiates independently, and deletes templates", () => {
    const store = new Map<string, string>();
    (globalThis as unknown as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    try {
      const source = makeProject("Starter", "blank");
      source.tailwind = true;
      source.tailwindMode = "build";
      source.packages = ["preact@10.25.4"];
      source.files.push(
        { id: "env", name: ".env.local", lang: "js", content: "TOKEN=private" },
        { id: "example", name: ".env.example", lang: "js", content: "TOKEN=replace-me" },
        { id: "npmrc", name: ".npmrc", lang: "js", content: "//registry.example/:_authToken=private" },
        { id: "git", name: ".git/config", lang: "js", content: "credential.helper=private" },
      );
      const tpl = createTemplateFromProject(source, "Preact Starter", "Minimal Preact template");
      expect(tpl.name).toBe("Preact Starter");
      expect(tpl.project).toMatchObject({ tailwind: true, tailwindMode: "build" });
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
      expect(duped[0]?.project.id).not.toBe(tpl.project.id);

      const refreshed = makeProject("New source", "blank");
      refreshed.files[0]!.content = "<h1>Updated template</h1>";
      const replaced = updateCustomTemplateProject(tpl.id, refreshed);
      expect(replaced.find(item => item.id === tpl.id)?.project.files[0]?.content).toBe("<h1>Updated template</h1>");

      const exported = serializeCustomTemplates(replaced);
      const imported = importCustomTemplates(exported);
      expect(imported).toHaveLength(4);
      expect(imported[0]?.id).not.toBe(replaced[0]?.id);
      expect(imported.find(item => item.name === "Preact v2")?.project.files[0]?.content).toBe("<h1>Updated template</h1>");

      const remaining = deleteCustomTemplate(tpl.id);
      expect(remaining).toHaveLength(3);
    } finally {
      delete (globalThis as unknown as { localStorage?: unknown }).localStorage;
    }
  });
});
