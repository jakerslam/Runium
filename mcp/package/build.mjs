import { build } from "esbuild";
import { mkdir, readFile, writeFile, chmod } from "node:fs/promises";
import path from "node:path";
const out = path.resolve("mcp/package/artifact");
await mkdir(out, { recursive: true });
const result = await build({ entryPoints: ["mcp/companion.mjs"], outfile: out + "/runium-mcp.mjs",
  bundle: true, minify: true, legalComments: "none", platform: "node", format: "esm", target: "node24", metafile: true,
  banner: { js: '#!/usr/bin/env node\nimport { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);' } });
await chmod(out + "/runium-mcp.mjs", 0o755);
await writeFile(out + "/package.json", JSON.stringify({ name: "runium-local-mcp", version: "0.6.0", private: true,
  type: "module", engines: { node: ">=24" }, bin: { "runium-mcp": "./runium-mcp.mjs" },
  files: ["runium-mcp.mjs", "THIRD-PARTY-NOTICES.txt", "README.md"] }, null, 2));
const packages = new Map();
for (const input of Object.keys(result.metafile.inputs)) {
  let dir = path.dirname(path.resolve(input));
  while (dir !== path.dirname(dir)) {
    try {
      const pkg = JSON.parse(await readFile(path.join(dir, "package.json"), "utf8"));
      if (pkg.name && pkg.version && dir.includes("node_modules")) {
        if (!packages.has(pkg.name + "@" + pkg.version)) {
          let license = "";
          for (const name of ["LICENSE", "LICENSE.md", "LICENSE.txt", "license", "license.md"]) {
            try { license = await readFile(path.join(dir, name), "utf8"); break; } catch {}
          }
          packages.set(pkg.name + "@" + pkg.version, pkg.license + "\n" + license);
        }
        break;
      }
    } catch {}
    dir = path.dirname(dir);
  }
}
await writeFile(out + "/THIRD-PARTY-NOTICES.txt", [...packages].sort(([a],[b]) => a.localeCompare(b)).map(([name, notice]) => name + "\n" + notice).join("\n\n"));
await writeFile(out + "/README.md", "# Runium local MCP companion\n\nRequires Node 24 or later. This private artifact is for local installation. Run `runium-mcp start` and keep the terminal open. Open AI Connections in Runium, connect the workspace, and approve the request in the terminal. For manual pairing run `runium-mcp pair` in another terminal. Preview client configuration with `runium-mcp setup`, then approve missing entries with `runium-mcp setup --apply`. Configure other MCP clients to run `runium-mcp stdio`. For native Ollama chat, independently run `runium-mcp local-ai` and paste its pairing code into Vibe Code → AI Connections → Local AI.\n\nUninstall with `npm uninstall -g runium-local-mcp`. Stop the companion before updating or removing it.\n");
await writeFile(out + "/README.md", (await readFile(out + "/README.md", "utf8")) +
  "\n## Persistent agent collaboration\n\nIn Runium, associate an agent with the project and choose its permissions. Copy the one-time credential into the MCP client’s private environment as `RUNIUM_AGENT_TOKEN` for the `runium-mcp stdio` process. Keep the credential out of prompts and source control. Pair the workspace and authorize the client in AI Connections. The agent can then use the collaboration tools according to its project grant. Conversations must be explicitly shared in Vibe Code. The browser and companion must remain connected for retrieval and reporting.\n");
console.log(out);
