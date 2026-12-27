import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import gitGateway from "./api/git";
import vibeGateway from "./api/vibe";
import feedbackGateway from "./api/feedback";

const localGitGateway: Plugin = {
  name: "runium-local-git-gateway",
  configureServer(server) {
    server.middlewares.use("/api/git", (request, response) => {
      void gitGateway(request, response);
    });
  },
};
const localVibeGateway: Plugin = {
  name: "runium-local-vibe-gateway",
  configureServer(server) {
    server.middlewares.use("/api/vibe", (request, response, next) => {
      if (request.method !== "POST") { void vibeGateway(request, response); return; }
      const chunks: Buffer[] = []; let size = 0; let ended = false;
      request.on("data", (chunk: Buffer) => {
        size += chunk.byteLength;
        if (size > 300_000 && !ended) { ended = true; response.statusCode = 413; response.end(JSON.stringify({ error: "Vibe request is too large." })); }
        else if (!ended) chunks.push(chunk);
      });
      request.on("end", () => {
        if (ended) return;
        try {
          (request as typeof request & { body?: unknown }).body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          void vibeGateway(request, response);
        } catch { response.statusCode = 400; response.setHeader("Content-Type", "application/json"); response.end(JSON.stringify({ error: "Vibe request JSON is invalid." })); }
      });
      request.on("error", error => { if (!response.writableEnded) next(error); });
    });
  },
};
const localFeedbackGateway: Plugin = {
  name: "runium-local-feedback",
  configureServer(server) {
    server.middlewares.use("/api/feedback", (request, response) => { void feedbackGateway(request, response); });
  },
};
export default defineConfig({
  plugins: [react(), localGitGateway, localVibeGateway, localFeedbackGateway],
  resolve: { alias: { assert: "assert/" }, dedupe: ["react", "react-dom"] },
  base: process.env.RUNIUM_BASE_PATH || "/",
  optimizeDeps: {
    include: ["react", "react-dom", "react-dom/client", "react/jsx-runtime", "react/jsx-dev-runtime", "dockview-react"],
    esbuildOptions: { target: "es2022" },
  },
  build: { target: "es2022" },
  test: { include: ["src/**/*.test.{ts,tsx}", "mcp/**/*.test.mjs", "experimental/native-runtime/*.test.mjs"], testTimeout: 15_000 },
  worker: { format: "es" },
});
