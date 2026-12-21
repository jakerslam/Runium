import { describe, expect, it, vi } from "vitest";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";
import { findUndeclaredImports, searchNpmPackages } from "./codeStudioNpmSearch";

describe("npm package search and import discovery", () => {
  it("detects undeclared bare imports while ignoring relative, URL, and Node built-in imports", async () => {
    const project = makeProject("Imports", "blank");
    project.packages = ["react@19.2.0"];
    project.files = [
      {
        id: "app",
        name: "App.tsx",
        lang: "js",
        content: [
          'import React from "react";',
          'import confetti from "canvas-confetti";',
          'import { format } from "@date-fns/tz/fp";',
          'import "./local";',
          'import fs from "node:fs";',
          'import x from "https://esm.sh/lodash";',
        ].join("\n"),
      },
    ];
    await expect(findUndeclaredImports(project)).resolves.toEqual(["canvas-confetti", "@date-fns/tz"]);
  });

  it("queries npm registry search, caches results, and handles rate limits", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({
          objects: [{ package: { name: "canvas-confetti", version: "1.9.3", description: "Confetti" } }],
        }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response("", { status: 429 }));

    const first = await searchNpmPackages("canvas-confetti");
    expect(first).toEqual([{ name: "canvas-confetti", version: "1.9.3", description: "Confetti", homepage: undefined }]);
    // Cached hit does not call fetch again
    const cached = await searchNpmPackages("canvas-confetti");
    expect(cached).toHaveLength(1);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await expect(searchNpmPackages("rate-limited-query")).rejects.toThrow(/rate limit/);
    fetchSpy.mockRestore();
  });

  it("extracts imports from Vue and Svelte <script> blocks without parsing template markup", async () => {
    const project = makeProject("Frameworks", "blank");
    project.packages = [];
    project.files = [
      {
        id: "v",
        name: "App.vue",
        lang: "js",
        content: '<template><div>import fake from "not-a-pkg"</div></template>\n<script setup>\nimport { ref } from "vue";\n</script>',
      },
      {
        id: "s",
        name: "Counter.svelte",
        lang: "js",
        content: '<script>\nimport confetti from "canvas-confetti";\n</script>\n<button>Hi</button>',
      },
    ];
    await expect(findUndeclaredImports(project)).resolves.toEqual(["vue", "canvas-confetti"]);
  });
});
