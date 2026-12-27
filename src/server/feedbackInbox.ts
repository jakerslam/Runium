import { createHmac, randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { validateFeedback, type FeedbackSubmission } from "../runtime/feedback.js";

const REPOSITORY = "jakerslam/runium-beta-feedback";
const MAX_BYTES = 1_430_000;
const WINDOW_MS = 10 * 60_000;
type Issue = { created_at: string; body: string | null; pull_request?: unknown };

function reply(res: ServerResponse, status: number, body: object) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(body));
}
function sameOrigin(req: IncomingMessage) {
  const origin = req.headers.origin;
  try { return typeof origin === "string" && new URL(origin).host === req.headers.host; }
  catch { return false; }
}
function indent(text: string) { return text.split(/\r?\n/).map(line => "    " + line).join("\n"); }
export function feedbackIssue(submission: FeedbackSubmission, fingerprint: string, now: Date, screenshotUrl?: string) {
  const titleText = submission.description.split(/\r?\n/)[0]!.replace(/[^\p{L}\p{N} .,!?'-]/gu, "").trim().slice(0, 80);
  return {
    title: `[${submission.category}] ${titleText || "Beta feedback"}`,
    labels: ["feedback", `type:${submission.category}`, "status:new"],
    body: [
      `<!-- runium-feedback:${fingerprint} -->`,
      `Submitted ${now.toISOString()}`,
      "### Description", indent(submission.description),
      ...(submission.context ? ["### Application", indent(submission.context.version + " · " + submission.context.view)] : []),
      ...(submission.reproduction ? ["### Reproduction steps", indent(submission.reproduction)] : []),
      ...(submission.expected ? ["### Expected behavior", indent(submission.expected)] : []),
      ...(submission.actual ? ["### Actual behavior", indent(submission.actual)] : []),
      ...(screenshotUrl ? ["### Screenshot", screenshotUrl] : []),
      ...(submission.email ? ["### Contact", indent(submission.email)] : []),
      ...(submission.diagnostics ? ["### Consented diagnostics", indent(JSON.stringify(submission.diagnostics, null, 2))] : []),
    ].join("\n\n"),
  };
}

export async function feedbackHandler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); reply(res, 405, { error: "Use POST to submit feedback." }); return; }
  if (!sameOrigin(req)) { reply(res, 403, { error: "Submit feedback from the Runium app." }); return; }
  if (!req.headers["content-type"]?.toLowerCase().startsWith("application/json")) { reply(res, 415, { error: "Expected JSON feedback." }); return; }
  const token = process.env.RUNIUM_FEEDBACK_GITHUB_TOKEN;
  if (!token) { reply(res, 503, { error: "Feedback is temporarily unavailable. Your draft is still here. Try again later." }); return; }
  try {
    let size = 0;
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      size += Buffer.byteLength(chunk);
      if (size > MAX_BYTES) { reply(res, 413, { error: "Feedback is too large. Shorten the description and try again." }); return; }
      chunks.push(Buffer.from(chunk));
    }
    let submission: FeedbackSubmission | null = null;
    try { submission = validateFeedback(JSON.parse(Buffer.concat(chunks).toString("utf8"))); } catch { /* invalid JSON */ }
    if (!submission) { reply(res, 400, { error: "Check the category, description, email and diagnostics, then try again." }); return; }
    const ip = String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "unknown").split(",")[0]!.trim();
    const fingerprint = createHmac("sha256", token).update(ip).digest("hex").slice(0, 32);
    const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "Runium-feedback", "Content-Type": "application/json" };
    const base = `https://api.github.com/repos/${REPOSITORY}`;
    const request = (url: string, init?: RequestInit) => fetch(url, { ...init, headers, signal: AbortSignal.timeout(12_000) });
    // Refuse to write if the configured inbox has become public.
    const repository = await request(base);
    if (!repository.ok || !(await repository.json() as { private?: boolean }).private) throw new Error("Inbox unavailable");
    const recent = await request(`${base}/issues?state=all&sort=created&direction=desc&per_page=100`);
    if (!recent.ok) throw new Error("Inbox unavailable");
    const now = new Date();
    const issues = (await recent.json() as Issue[]).filter(issue => !issue.pull_request && now.getTime() - Date.parse(issue.created_at) < WINDOW_MS);
    if (issues.length >= 40 || issues.filter(issue => issue.body?.includes(`<!-- runium-feedback:${fingerprint} -->`)).length >= 4) {
      res.setHeader("Retry-After", "600");
      reply(res, 429, { error: "Too many submissions recently. Please try again in 10 minutes." }); return;
    }
    let screenshotUrl: string | undefined;
    if (submission.screenshot) {
      const { mime, base64 } = submission.screenshot;
      const bytes = Buffer.from(base64, "base64");
      const valid = mime === "image/png"
        ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
      if (!valid || bytes.length > 1_048_576) { reply(res, 400, { error: "Choose a PNG or JPEG screenshot under 1 MB." }); return; }
      const path = `screenshots/${randomUUID()}.${mime === "image/png" ? "png" : "jpg"}`;
      const upload = await request(`${base}/contents/${path}`, {
        method: "PUT", body: JSON.stringify({ message: "Add feedback screenshot", content: base64 }),
      });
      if (!upload.ok) throw new Error("Screenshot upload unavailable");
      const result = await upload.json() as { commit?: { sha?: string } };
      if (!result.commit?.sha || !/^[a-f0-9]{40}$/.test(result.commit.sha)) throw new Error("Invalid upload response");
      screenshotUrl = `https://github.com/${REPOSITORY}/blob/${result.commit.sha}/${path}`;
    }
    const issue = await request(`${base}/issues`, { method: "POST", body: JSON.stringify(feedbackIssue(submission, fingerprint, now, screenshotUrl)) });
    if (!issue.ok) throw new Error("Inbox unavailable");
    reply(res, 201, { ok: true });
  } catch {
    reply(res, 503, { error: "Feedback could not be delivered. Your draft is still here. Try again later." });
  }
}
