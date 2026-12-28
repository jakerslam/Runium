import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(process.argv[2] ?? 'http://127.0.0.1:5174/workspace');
const results = [];
async function measure(name, action) {
  const start = performance.now();
  await action();
  results.push({ interaction: name, elapsedMs: Math.round(performance.now() - start) });
}
for (const view of ['Simple Dev', 'Pro Dev', 'Vibe Code']) {
  await measure(view + ' switch', () => page.getByRole('button', { name: view, exact: true }).click());
}
await measure('conversation menu open', () => page.locator('.rn-vibe-title-trigger').click());
await page.keyboard.press('Escape');
await measure('preview inspector open', () => page.getByRole('button', { name: 'Preview', exact: true }).click());
await page.getByRole('button', { name: 'Pro Dev', exact: true }).click();
await measure('Explorer menu open', () => page.getByRole('button', { name: 'Explorer actions' }).click());
await page.keyboard.press('Escape');
const file = page.locator('.cp-file-name-open').first();
await measure('file open', () => file.click());
await page.getByRole('button', { name: 'Simple Dev', exact: true }).click();
const separator = page.getByRole('separator', { name: 'Resize editors and preview' });
const box = await separator.boundingBox();
if (box) await measure('resize via keyboard', async () => { await separator.focus(); await page.keyboard.press('ArrowDown'); });
await browser.close();
await writeFile('docs/quality/evidence/cross-view-craftsmanship/candidate-interaction-times.json', JSON.stringify(results, null, 2) + '\n');
