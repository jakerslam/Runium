// Opt-in local integration check. This sends one real inference request.
if (process.env.RUNIUM_TEST_OMNIROUTE !== "1") {
  throw new Error("Set RUNIUM_TEST_OMNIROUTE=1 to authorize one local inference request.");
}
const origin = new URL(process.env.RUNIUM_TEST_URL ?? "http://127.0.0.1:43132");
if (origin.protocol !== "http:" || !["localhost", "127.0.0.1"].includes(origin.hostname) ||
    origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) {
  throw new Error("The test requires a loopback Runium origin.");
}
const token = process.env.RUNIUM_TEST_USER_TOKEN;
if (!token || token.length < 32) throw new Error("Set a local test user's session token.");
async function request(body) {
  const response = await fetch(new URL("/api/vibe", origin), {
    method: "POST", redirect: "error", headers: {
      "content-type": "application/json", origin: origin.origin, "x-runium-user-session": token,
    }, body: JSON.stringify({ provider: "omniroute", ...body }), signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new Error(`${body.action} failed with HTTP ${response.status}`);
  return response;
}
const models = await (await request({ action: "models" })).json();
if (!models.models?.some(model => model.id === "auto")) throw new Error("Auto policy unavailable.");
const stream = await (await request({ action: "chat", model: "auto", messages: [
  { role: "user", content: "Reply with READY only." },
] })).text();
const events = stream.split("\n").filter(line => line.startsWith("data: ")).map(line => JSON.parse(line.slice(6)));
const text = events.filter(event => event.type === "text").map(event => event.text).join("");
if (!text.includes("READY") || !events.some(event => event.type === "done") || !events.some(event => event.type === "usage")) {
  throw new Error("Inference did not return the expected text, usage and completion marker.");
}
const usage = await (await request({ action: "usage", period: "today", timezone: "UTC" })).json();
if (!usage.summary?.totals?.requests) throw new Error("Usage was not recorded.");
console.log(JSON.stringify({ models: models.models.length, inference: "READY", usage: events.find(event => event.type === "usage"), recordedRequests: usage.summary.totals.requests }));
