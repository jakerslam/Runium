// Read-only transport probe. This never starts or exposes the native service.
import http from "node:http";
import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
const origin = "https://runium.vercel.app";
const server = http.createServer((req, res) => {
  if (req.method !== "GET" || req.url !== "/probe" || req.headers.origin !== origin) {
    res.writeHead(403); return res.end();
  }
  res.writeHead(200, { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Private-Network": "true", "content-type": "application/json" });
  res.end('{"probe":true}');
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  const response = await page.goto(origin, { waitUntil: "domcontentloaded" });
  const probe = () => page.evaluate(async url => {
    try { return await (await fetch(url, { signal: AbortSignal.timeout(8000) })).json(); }
    catch { return { probe: false }; }
  }, "http://127.0.0.1:" + server.address().port + "/probe");
  const before = await probe();
  await context.grantPermissions(["local-network-access"], { origin });
  const after = await probe();
  console.log(JSON.stringify({ origin, httpStatus: response?.status(), beforePermission: before.probe, afterPermission: after.probe }));
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
