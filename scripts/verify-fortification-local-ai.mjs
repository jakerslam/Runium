import { startLocalAi } from "../mcp/local-ai.mjs";

// Pairing codes are printed by the bridge on disconnect. Keep them out of test logs.
const originalError = console.error;
console.error = (...args) => { if (!String(args[0]).startsWith("New Local AI pairing code:")) originalError(...args); };
const origin = "http://127.0.0.1:5192";
let code = "";
let bridge;
let token;
const checks = {}, timingsMs = {};
const start = Date.now();
async function launch() {
  bridge = await startLocalAi({ port: 0, origins: [origin], onReady: value => { code = value; } });
}
async function post(path, data, signal) {
  const port = bridge.server.address().port;
  return fetch(`http://127.0.0.1:${port}${path}`, { method: "POST", signal,
    headers: { origin, "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) },
    body: JSON.stringify(data) });
}
async function json(path, data) {
  const response = await post(path, data);
  if (!response.ok) throw Error(path + " returned " + response.status);
  return response.json();
}
try {
  await launch();
  token = (await json("/pair", { code })).token;
  checks.pair = true;
  const discovery = await json("/models", {});
  const model = process.env.RUNIUM_TEST_LOCAL_MODEL ?? discovery.models[0]?.id;
  if (!model || !discovery.models.some(item => item.id === model)) throw Error("No verified installed local model");
  checks.discovery = true;
  const began = Date.now();
  const response = await post("/chat", { model, messages: [{ role: "user", content: "Explain a JavaScript array in two short sentences." }], context: 2048, limit: 64 });
  if (!response.ok || !response.body) throw Error("Chat failed");
  let chunks = 0, complete = false;
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let buffered = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!chunks++) timingsMs.firstChunk = Date.now() - began;
    buffered += decoder.decode(value, { stream: true });
    for (const line of buffered.split("\n").slice(0, -1)) {
      if (line && JSON.parse(line).done) complete = true;
    }
    buffered = buffered.split("\n").at(-1);
  }
  if (!complete) throw Error("Chat did not finish");
  checks.streaming = true; timingsMs.chat = Date.now() - began;
  const abort = new AbortController();
  const cancelled = await post("/chat", { model, messages: [{ role: "user", content: "Count from one to one hundred." }], context: 2048, limit: 256 }, abort.signal);
  if (!cancelled.ok || !cancelled.body) throw Error("Cancellation chat failed");
  const stream = cancelled.body.getReader();
  await stream.read(); abort.abort();
  await stream.cancel().catch(() => {});
  checks.cancellation = true;
  await new Promise(resolve => setTimeout(resolve, 500));
  await json("/disconnect", {});
  checks.disconnect = true;
  await bridge.close(); bridge = null; token = "";
  await launch();
  token = (await json("/pair", { code })).token;
  checks.reconnect = true;
  await json("/disconnect", {});
  console.log(JSON.stringify({ model, checks, timingsMs: { ...timingsMs, total: Date.now() - start }, method: "Real local Ollama through the private bridge; no model installation or deletion." }, null, 2));
} finally {
  if (bridge) await bridge.close();
}
