import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import gitGateway from "./api/git";

const localGitGateway: Plugin = {
  name: "runium-local-git-gateway",
  configureServer(server) {
    server.middlewares.use("/api/git", (request, response) => {
      void gitGateway(request, response);
    });
  },
};
export default defineConfig({
  plugins: [react(), localGitGateway],
  resolve: { alias: { assert: "assert/" } },
  base: process.env.RUNIUM_BASE_PATH || "/",
  optimizeDeps: { esbuildOptions: { target: "es2022" } },
  build: { target: "es2022" },
  test: { include: ["src/**/*.test.{ts,tsx}"] },
  worker: { format: "es" },
});
