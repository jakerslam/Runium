import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const [base = 'http://127.0.0.1:5174', phase = 'after'] = process.argv.slice(2);
const output = 'docs/quality/evidence/cross-view-craftsmanship';
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const measurements = [];
const files = [
  ['index.html', '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="styles.css"></head><body><main><p class="eyebrow">MARKET LENS</p><h1>Find a place to start asking.</h1><p>Explore market signals and track your research.</p><button id="explore">Explore signals</button><output id="result"></output></main><script src="script.js"></script></body></html>'],
  ['styles.css', 'body { margin: 0; background: #193b35; color: #e7f3da; font: 16px/1.5 system-ui; } main { padding: 32px; } h1 { font-size: 36px; line-height: 1.1; } .eyebrow { letter-spacing: .15em; } button { padding: 9px 14px; }'],
  ['script.js', 'document.querySelector("#explore").addEventListener("click", () => {\n  document.querySelector("#result").textContent = " Signals ready";\n});\n'],
  ['src/signals.ts', 'export const signalCount: number = "invalid";\nexport const label = "Market signals";\n'],
  ['README.md', '# Market Lens\n\nA small research workspace.\n'],
].map(([name, content], i) => ({ id: 'craft-file-' + i, name, content, lang: name.endsWith('.html') ? 'html' : name.endsWith('.css') ? 'css' : 'js' }));
const project = { id: 'craft-market', name: 'Market Lens Research Workspace', files, packages: [] };
for (const theme of ['light', 'dark']) for (const [width, height] of [[1920,1080],[1440,900],[1280,800],[768,900]]) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: theme });
  await page.addInitScript(({ theme, project }) => {
    if (window.top !== window || sessionStorage.getItem('cross-view-seeded')) return;
    localStorage.setItem('runium:theme:v1', JSON.stringify({ app: theme, editor: 'match', terminal: 'match' }));
    localStorage.setItem('lycium_code_sandbox_projects_v1', JSON.stringify([project]));
    localStorage.setItem('lycium.code-studio.active-project.v1', project.id);
    localStorage.setItem('runium:vibe:thread:v2:' + project.id, JSON.stringify({ active: {
      id: 'craft-thread', title: 'Improve the market header', updatedAt: Date.now(), messages: [
        { role: 'user', content: 'Improve the market header and keep the layout responsive.', time: Date.now() },
        { role: 'assistant', content: 'The header can use a clearer hierarchy. I suggest updating the spacing in styles.css.', time: Date.now() },
      ] }, archived: [] }));
    sessionStorage.setItem('cross-view-seeded', '1');
  }, { theme, project });
  await page.goto(base + '/#/studio/' + project.id);
  for (const view of ['Simple Dev', 'Pro Dev', 'Vibe Code']) {
    const start = Date.now();
    await page.getByRole('button', { name: view, exact: true }).click({ timeout: 20000 });
    await page.waitForTimeout(450);
    const name = view.toLowerCase().replaceAll(' ', '-');
    await page.screenshot({ path: `${output}/${phase}-${theme}-${width}-${name}.jpg`, type: 'jpeg', quality: 80 });
    measurements.push({ theme, width, view, captureMs: Date.now() - start });
    if (width === 1440 && view === 'Vibe Code') {
      await page.getByRole('button', { name: 'New conversation', exact: true }).first().click();
      await page.waitForTimeout(350);
      await page.screenshot({ path: `${output}/${phase}-${theme}-1440-vibe-empty.jpg`, type: 'jpeg', quality: 80 });
    }
  }
  await page.close();
}
await browser.close();
await writeFile(`${output}/${phase}-capture-times.json`, JSON.stringify(measurements, null, 2) + '\n');
