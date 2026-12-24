import { expect, test } from "@playwright/test";

test("preview, file switching, and a large source file have measured interaction baselines", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  const workspaceStarted = performance.now();
  await page.goto("/workspace");
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 15_000 });
  const workspaceToPreviewMs = Math.round(performance.now() - workspaceStarted);
  const startupJavaScript = await page.evaluate(() => {
    const assets = performance.getEntriesByType("resource")
      .filter((entry) => entry.name.startsWith(location.origin) && /\.js(?:\?|$)/.test(entry.name))
      .map((entry) => {
        const resource = entry as PerformanceResourceTiming;
        return { name: new URL(resource.name).pathname, encodedBytes: resource.encodedBodySize, decodedBytes: resource.decodedBodySize, transferredBytes: resource.transferSize };
      });
    return {
      assetCount: assets.length,
      encodedBytes: assets.reduce((total, asset) => total + asset.encodedBytes, 0),
      decodedBytes: assets.reduce((total, asset) => total + asset.decodedBytes, 0),
      transferredBytes: assets.reduce((total, asset) => total + asset.transferredBytes, 0),
      assets,
    };
  });
  const editor = page.getByRole("textbox", { name: "Code editor index.html" });
  const previewLatencies: number[] = [];

  for (let sample = 1; sample <= 4; sample++) {
    const started = performance.now();
    await editor.fill(`<main><h1>Preview sample ${sample}</h1></main>`);
    await page.getByRole("button", { name: "Run", exact: true }).click();
    await expect(preview.getByRole("heading", { name: `Preview sample ${sample}` })).toBeVisible();
    previewLatencies.push(Math.round(performance.now() - started));
  }

  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  const switchStarted = performance.now();
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "script.js", exact: true }).click();
  const scriptEditor = page.getByRole("textbox", { name: "Code editor script.js" });
  await expect(scriptEditor).toBeVisible();
  const fileSwitchMs = Math.round(performance.now() - switchStarted);

  const heapBefore = await page.evaluate(() => (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null);
  const largeSource = Array.from({ length: 2_000 }, (_, index) => `const sample${index} = ${index};`).join("\n");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(page.url()).origin });
  await page.evaluate(async source => navigator.clipboard.writeText(source), largeSource);
  await scriptEditor.click();
  await page.evaluate(() => {
    const starts = new WeakMap<Event, number>();
    const tracker = { pasteHandlerMs: null as number | null, pasteToPaintMs: null as number | null };
    (window as Window & { __runiumPasteTracker?: typeof tracker }).__runiumPasteTracker = tracker;
    document.addEventListener("paste", event => starts.set(event, performance.now()), true);
    document.addEventListener("paste", event => {
      const started = starts.get(event);
      if (started === undefined) return;
      tracker.pasteHandlerMs = performance.now() - started;
      requestAnimationFrame(() => requestAnimationFrame(() => { tracker.pasteToPaintMs = performance.now() - started; }));
    }, false);
  });
  await page.keyboard.press("ControlOrMeta+A");
  const pasteStarted = performance.now();
  await page.keyboard.press("ControlOrMeta+V");
  await expect(scriptEditor).toContainText("const sample1999 = 1999;", { timeout: 15_000 });
  const clipboardPasteToVisibleMs = Math.round(performance.now() - pasteStarted);
  await page.waitForFunction(() => (window as Window & { __runiumPasteTracker?: { pasteToPaintMs: number | null } }).__runiumPasteTracker?.pasteToPaintMs !== null);
  const pasteProcessing = await page.evaluate(() => {
    const tracker = (window as Window & { __runiumPasteTracker?: { pasteHandlerMs: number | null; pasteToPaintMs: number | null } }).__runiumPasteTracker;
    return { pasteHandlerMs: tracker?.pasteHandlerMs ?? null, pasteToPaintMs: tracker?.pasteToPaintMs ?? null };
  });
  expect(pasteProcessing.pasteHandlerMs).not.toBeNull();
  expect(pasteProcessing.pasteToPaintMs).not.toBeNull();
  await expect(scriptEditor).toContainText("const sample1999 = 1999;");
  const heapAfter = await page.evaluate(() => (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null);
  await page.screenshot({ path: "test-results/dx-perf-large-file.png", fullPage: true });

  const metrics = { startupJavaScript, workspaceToPreviewMs, previewLatenciesMs: previewLatencies, fileSwitchMs, largeFileLines: 2_000, largeFileCharacters: largeSource.length, clipboardPasteToVisibleMs, ...pasteProcessing, heapBefore, heapAfter };
  console.info("[DX benchmark] " + JSON.stringify(metrics));
  test.info().annotations.push({ type: "metrics", description: JSON.stringify(metrics) });
  test.info().annotations.push({ type: "usability", description: "Measured four visible edit-run-preview cycles, one visible Explorer file switch, and a real 2,000-line clipboard paste. Paste-event handling and next-paint timing are recorded inside Chromium separately from the automation wall time. Heap readings use Chromium performance.memory when available and are informational only." });
  expect(workspaceToPreviewMs).toBeLessThan(8_000);
});

test("workspace startup and reload readiness baseline", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const samples: number[] = [];
  for (let sample = 0; sample < 3; sample++) {
    const started = Date.now();
    await page.goto("/workspace");
    await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toBeVisible();
    samples.push(Date.now() - started);
    if (sample === 0) await page.screenshot({ path: "test-results/dx-startup-ready.png", fullPage: true });
  }
  const sorted = [...samples].sort((a, b) => a - b);
  console.info("[DX benchmark] workspaceReadyMs=" + samples.join(","));
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ workspaceReadyMs: samples, medianMs: sorted[1], p95Ms: sorted[2] }) });
  expect(sorted[2]).toBeLessThan(8_000);
});
