import { expect, test } from "@playwright/test";

test("read-only Code Mode uses actual workspace services and rejects unauthorized access", async ({ page }) => {
  await page.goto("/workspace");
  const result = await page.evaluate(async () => {
    const workspaceUrl = "/src/runtime/runiumMcpWorkspace.ts";
    const projectUrl = "/src/components/Utilities/codePlaygroundHelpers.ts";
    const { RuniumMcpWorkspace } = await import(/* @vite-ignore */ workspaceUrl);
    const { makeProject } = await import(/* @vite-ignore */ projectUrl);
    const project = makeProject("Code Mode test");
    project.files = [
      { id: "one", name: "src/example.ts", lang: "ts", content: "export const answer = 42;" },
      { id: "secret", name: ".env", lang: "text", content: "CANARY_SECRET_VALUE" },
    ];
    let valid = true;
    const host = {
      project: () => project, activeFile: () => "one", diagnostics: () => [], checkpoints: async () => [],
      git: async () => ({ branch: "main", rows: [] }),
    };
    const workspace = new RuniumMcpWorkspace(host, project.id, "read", () => valid);
    let disabled = false;
    try { await workspace.invoke("run_code_mode", {}); } catch { disabled = true; }
    workspace.setCodeModeEnabled(true);
    const info = await workspace.invoke("run_code_mode", {});
    const plan = await workspace.invoke("run_code_mode", { code: `async () => {
      const names = await codemode.search({ query: "search_files" });
      const signature = await codemode.describe({ name: "read_file" });
      const matches = await codemode.search_files({ query: "answer" });
      const file = await codemode.read_file({ path: matches.matches[0].path });
      let protectedFile = false, mutation = false, malformed = false;
      try { await codemode.read_file({ path: ".env" }); } catch { protectedFile = true; }
      try { await codemode.create_file({ path: "x" }); } catch { mutation = true; }
      try { await codemode.read_file({ path: 12 }); } catch { malformed = true; }
      return { names, signature: signature.includes("read_file"), content: file.content, protectedFile, mutation, malformed };
    }` });
    valid = false;
    let revoked = false;
    try { await workspace.invoke("run_code_mode", {}); } catch { revoked = true; }
    workspace.close();
    return { disabled, info, plan, revoked };
  });
  expect(result.disabled).toBe(true);
  expect(result.revoked).toBe(true);
  expect(result.info.description).toContain("codemode.search");
  expect(result.plan.result).toMatchObject({ signature: true, content: "export const answer = 42;", protectedFile: true, mutation: true, malformed: true });
});
