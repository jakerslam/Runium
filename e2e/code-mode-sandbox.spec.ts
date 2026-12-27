import { expect, test } from "@playwright/test";

test("worker sandbox composes tools and denies network, storage and nested workers", async ({ page }) => {
  await page.goto("/workspace");
  const result = await page.evaluate(async () => {
    const url = "/src/runtime/codeModeSandbox.ts";
    const { RuniumWorkerExecutor } = await import(/* @vite-ignore */ url);
    const controller = new AbortController();
    const executor = new RuniumWorkerExecutor({ signal: controller.signal, isCurrent: () => true });
    return executor.execute(`async () => {
      const a = await codemode.lookup({ n: 2 });
      const b = await Promise.all([codemode.lookup({ n: a.n }), codemode.lookup({ n: 4 })]);
      let storage = false;
      try { await indexedDB.open("runium-canary"); storage = true; } catch {}
      return { sum: b[0].n + b[1].n, fetch: typeof fetch, worker: typeof Worker, storage };
    }`, { lookup: async (arg: { n: number }) => ({ n: arg.n + 1 }) });
  });
  expect(result.error).toBeUndefined();
  expect(result.result).toMatchObject({ sum: 9, fetch: "undefined", worker: "undefined", storage: false });
});

test("worker timeout and cancellation stop synchronous and pending programs", async ({ page }) => {
  await page.goto("/workspace");
  const results = await page.evaluate(async () => {
    const url = "/src/runtime/codeModeSandbox.ts";
    const { RuniumWorkerExecutor } = await import(/* @vite-ignore */ url);
    const controller = new AbortController();
    const executor = new RuniumWorkerExecutor({ signal: controller.signal, isCurrent: () => true, durationMs: 500 });
    const timed = await executor.execute("async () => { while (true) {} }", {});
    const pending = executor.execute("async () => await new Promise(() => {})", {});
    setTimeout(() => controller.abort(), 100);
    return [timed, await pending];
  });
  expect(results[0].error).toMatch(/timed out/i);
  expect(results[1].error).toMatch(/cancelled/i);
});

test("worker enforces call, parallel, result and revocation boundaries", async ({ page }) => {
  await page.goto("/workspace");
  const results = await page.evaluate(async () => {
    const url = "/src/runtime/codeModeSandbox.ts";
    const { RuniumWorkerExecutor } = await import(/* @vite-ignore */ url);
    const controller = new AbortController();
    let current = true, calls = 0;
    const executor = new RuniumWorkerExecutor({ signal: controller.signal, isCurrent: () => current });
    const denied = await executor.execute("async () => { for (let i=0;i<40;i++) await codemode.read({}); }",
      { read: async () => { calls++; return 1; } });
    const oversized = await executor.execute("async () => 'x'.repeat(140000)", {});
    const parallel = await executor.execute("async () => Promise.all(Array.from({length: 8}, () => codemode.read({})))",
      { read: async () => { await new Promise(resolve => setTimeout(resolve, 100)); return 1; } });
    const pending = executor.execute("async () => await codemode.read({})",
      { read: async () => { await new Promise(resolve => setTimeout(resolve, 300)); return "private"; } });
    setTimeout(() => { current = false; }, 100);
    return { denied, calls, oversized, parallel, revoked: await pending };
  });
  expect(results.denied.error).toMatch(/budget/i);
  expect(results.calls).toBeLessThanOrEqual(32);
  expect(results.oversized.error).toMatch(/limit/i);
  expect(results.parallel.error).toBeTruthy();
  expect(results.revoked.error).toMatch(/cancelled/i);
  expect(results.revoked.result).toBeUndefined();
});

test("sandbox blocks external scripts and parent message spoofing", async ({ page }) => {
  await page.goto("/workspace");
  const requests: string[] = [];
  await page.route("**/code-mode-network-canary.js", route => { requests.push(route.request().url()); return route.abort(); });
  const result = await page.evaluate(async () => {
    const url = "/src/runtime/codeModeSandbox.ts";
    const { RuniumWorkerExecutor } = await import(/* @vite-ignore */ url);
    const executor = new RuniumWorkerExecutor({ signal: new AbortController().signal, isCurrent: () => true });
    const pending = executor.execute("async () => { try { await import(" + JSON.stringify(location.origin + "/code-mode-network-canary.js") + "); return false; } catch { return true; } }", {});
    window.dispatchEvent(new MessageEvent("message", { data: { type: "done", result: "spoofed" } }));
    return pending;
  });
  expect(result.result).toBe(true);
  expect(requests).toEqual([]);
});
