import { afterEach, describe, expect, it, vi } from "vitest";
import { createServer, type Server } from "node:http";
import { AddressInfo } from "node:net";
import { feedbackHandler, feedbackIssue } from "./feedbackInbox";
import { describeBrowser, validateFeedback } from "../runtime/feedback";

let server: Server | undefined;
const realFetch = globalThis.fetch;
it("validates optional feedback details and bounded raster attachments", () => {
  const base = { category: "bug", description: "Preview failed", context: { version: "0.14.0-dev", view: "Simple Dev" } } as const;
  expect(validateFeedback({ ...base, reproduction: "Open preview", expected: "Refresh", actual: "Blank",
    screenshot: { mime: "image/png", base64: "iVBORw0KGgo=" } })).toMatchObject({
      reproduction: "Open preview", context: base.context, screenshot: { mime: "image/png" },
    });
  expect(validateFeedback({ ...base, screenshot: { mime: "image/svg+xml", base64: "AAAA" } })).toBeNull();
  expect(validateFeedback({ ...base, screenshot: { mime: "image/png", base64: "AAAA" } })).toBeNull();
  expect(validateFeedback({ ...base, expected: "x".repeat(2001) })).toBeNull();
  expect(validateFeedback({ ...base, context: { version: "<script>", view: "Simple Dev" } })).toBeNull();
  expect(feedbackIssue({ ...base, category: "bug", reproduction: "Open preview" }, "abc", new Date(0),
    "https://github.com/example/screenshot").body).toContain("### Reproduction steps");
});
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
  server = undefined;
});
async function start() {
  server = createServer((req, res) => { void feedbackHandler(req, res); });
  await new Promise<void>(resolve => server!.listen(0, "127.0.0.1", resolve));
  const host = "127.0.0.1:" + (server.address() as AddressInfo).port;
  return { host, send: (body: unknown, origin = "http://" + host) => realFetch("http://" + host, {
    method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body),
  }) };
}
const submission = { category: "bug", description: "Tabs disappear" };
const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
describe("feedback inbox", () => {
  it("accepts only structured, bounded diagnostics and strips unrelated fields", () => {
    expect(validateFeedback({ ...submission, source: "secret" })).toEqual(submission);
    expect(validateFeedback({ ...submission, description: "x".repeat(4001) })).toBeNull();
    expect(validateFeedback({ ...submission, email: "invalid" })).toBeNull();
    expect(validateFeedback({ ...submission, diagnostics: { version: "1", view: "Simple Dev", browser: "Chrome", os: "Linux", viewport: "390x844", errors: ["secret"] } })).toBeNull();
    expect(describeBrowser("Mozilla Android Chrome/120")).toEqual({ browser: "Chrome", os: "Android" });
  });
  it("renders user content as inert issue text", () => {
    const issue = feedbackIssue({ category: "bug", description: "@owner\n# heading\n<script>" }, "abc", new Date(0));
    expect(issue.title).not.toContain("@");
    expect(issue.body).toContain("    @owner\n    # heading\n    <script>");
    expect(issue.labels).toContain("status:new");
  });
  it("rejects cross-origin and unconfigured requests", async () => {
    const app = await start();
    expect((await app.send(submission, "https://other.example")).status).toBe(403);
    vi.stubEnv("RUNIUM_FEEDBACK_GITHUB_TOKEN", "");
    expect((await app.send(submission)).status).toBe(503);
  });
  it("writes only to a private inbox and enforces shared rate limits", async () => {
    vi.stubEnv("RUNIUM_FEEDBACK_GITHUB_TOKEN", "test-token");
    let writes = 0;
    let privateRepo = true;
    let recent: { created_at: string; body: string }[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (init?.method === "POST") { writes++; return Response.json({ number: 1 }, { status: 201 }); }
      return Response.json(url.includes("/issues?") ? recent : { private: privateRepo });
    });
    const app = await start();
    expect((await app.send({ ...submission, description: "" })).status).toBe(400);
    expect((await app.send(submission)).status).toBe(201);
    expect(writes).toBe(1);
    privateRepo = false;
    expect((await app.send(submission)).status).toBe(503);
    privateRepo = true;
    recent = Array.from({ length: 40 }, () => ({ created_at: new Date().toISOString(), body: "" }));
    expect((await app.send(submission)).status).toBe(429);
    expect(writes).toBe(1);
  });
  it("uploads a consented screenshot only after checking the private inbox", async () => {
    vi.stubEnv("RUNIUM_FEEDBACK_GITHUB_TOKEN", "test-token");
    const calls: { url: string; method: string; body?: string }[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      calls.push({ url, method: init?.method ?? "GET", body: init?.body as string | undefined });
      if (init?.method === "PUT") return Response.json({ commit: { sha: "a".repeat(40) } });
      if (init?.method === "POST") return Response.json({ number: 1 }, { status: 201 });
      return Response.json(url.includes("/issues?") ? [] : { private: true });
    });
    const app = await start();
    expect((await app.send({ ...submission, screenshot: { mime: "image/png", base64: "iVBORw0KGgo=" } })).status).toBe(400);
    expect(calls.map(c => c.method)).toEqual(["GET", "GET"]);
    calls.length = 0;
    expect((await app.send({ ...submission, screenshot: { mime: "image/png", base64: png } })).status).toBe(201);
    expect(calls.map(c => c.method)).toEqual(["GET", "GET", "PUT", "POST"]);
    expect(calls[2]!.url).toContain("/contents/screenshots/");
    expect(JSON.parse(calls[3]!.body!).body).toContain("/blob/" + "a".repeat(40) + "/screenshots/");
  });
});
