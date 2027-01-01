import { chromium } from "@playwright/test";
import { performance } from "node:perf_hooks";
import { mapVisualHtml } from "../src/runtime/visualDev/html.ts";
import { snapVisualMovement } from "../src/runtime/visualDev/snapping.ts";

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const cdp = await page.context().newCDPSession(page);
await cdp.send("Performance.enable");
const distribution = samples => {
  const sorted = [...samples].sort((a,b) => a-b);
  const at = p => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] * 100) / 100;
  return { samples: sorted.length, p50: at(.5), p95: at(.95), max: at(1) };
};
const results = [];
try {
  for (const count of [100, 1000, 4000, 10000]) {
    const html = "<!doctype html><html><body><main>" + Array.from({ length: count - 1 }, (_, i) =>
      `<div class="item">${i}</div>`).join("") + "</main></body></html>";
    const cpu = process.cpuUsage(), memory = process.memoryUsage().heapUsed;
    let start = performance.now(), mapping;
    try {
      const map = mapVisualHtml(html, { projectId:"bench", fileId:"html", path:"index.html", revision:"bench", buildId:"bench" });
      mapping = { ms: performance.now() - start, mapped: map.refs.size };
    } catch (error) { mapping = { ms: performance.now() - start, error: error.message }; }
    start = performance.now();
    await page.setContent("<style>.item{display:inline-block;width:60px;height:24px}</style>" + html);
    const renderMs = performance.now() - start;
    const geometry = await page.evaluate(async () => {
      const items = document.querySelectorAll(".item");
      const frames = [], selection = [];
      let previous = performance.now();
      for (let i = 0; i < 40; i++) {
        await new Promise(resolve => requestAnimationFrame(now => { frames.push(now - previous); previous = now; resolve(); }));
        const start = performance.now();
        const rect = items[(i * 97) % items.length].getBoundingClientRect();
        selection.push(performance.now() - start);
        if (!rect.width) throw new Error("Missing geometry");
      }
      return { frames, selection };
    });
    const peers = Array.from({length:1000}, (_, i) => ({ left:i%50*60, top:Math.floor(i/50)*24, width:60, height:24 }));
    const snap = [];
    for (let i=0;i<100;i++) {
      start=performance.now();
      snapVisualMovement({left:0,top:0,width:60,height:24},peers,i,i,false);
      snap.push(performance.now()-start);
    }
    const metrics = await cdp.send("Performance.getMetrics");
    const heap = metrics.metrics.find(m => m.name === "JSHeapUsedSize")?.value;
    const used = process.cpuUsage(cpu);
    results.push({ elements: count, mapping, browserRenderMs:Math.round(renderMs),
      selectionMs:distribution(geometry.selection), animationFrameMs:distribution(geometry.frames),
      snap1000PeersMs:distribution(snap), browserHeapBytes:heap, nodeHeapDeltaBytes:process.memoryUsage().heapUsed-memory,
      nodeCpuMs:(used.user+used.system)/1000 });
  }
  console.log(JSON.stringify({ browser:await browser.version(), note:"Synthetic DOM and source mapping; not full workspace interaction or persistence timings.", results }, null, 2));
} finally { await browser.close(); }
