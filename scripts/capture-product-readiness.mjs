import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
const browser=await chromium.launch({headless:true});
const dir=process.env.RUNIUM_EVIDENCE_DIR ?? 'docs/quality/evidence/product-readiness';
const origin=process.env.RUNIUM_EVIDENCE_URL ?? 'http://localhost:5399';
await mkdir(dir,{recursive:true});
for(const theme of ['light','dark']){
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 await page.addInitScript(t=>localStorage.setItem('runium:theme:v1',JSON.stringify({app:t,editor:'match',terminal:'match'})),theme);
 const shot=async name=>{await page.evaluate(async()=>{await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))});await page.screenshot({path:dir+'/'+theme+'-'+name+'.png',animations:'disabled'});};
 await page.goto(origin+'/#/home/overview');
 await page.getByRole('heading',{name:'Overview',exact:true}).waitFor(); await page.getByText('Loading projects...').waitFor({state:'hidden'}); await shot('home');
 await page.getByRole('button',{name:'New project',exact:true}).first().click();await shot('create');
 await page.getByLabel('Project name').fill('Readiness sample');
 await page.getByRole('button',{name:'Create project',exact:true}).last().click();
 await page.getByRole('link',{name:'Runium',exact:true}).click();
 await page.goto(origin+'/#/home/library');await page.getByRole('button',{name:'Open Readiness sample'}).waitFor();await shot('library');
 await page.goto(origin+'/#/home/settings');await page.getByRole('heading',{name:'Settings',exact:true}).waitFor();await shot('settings');
 await page.goto(origin+'/workspace');
 for(const [view,name] of [['Simple Dev','simple'],['Pro Dev','pro'],['Vibe Code','vibe']]){
  await page.getByRole('button',{name:view,exact:true}).click();await shot(name);
 }
 await page.getByRole('button',{name:'Project Options'}).click();
 await page.getByRole('button',{name:'AI Connections',exact:true}).first().click();await shot('connections');
 await page.getByRole('button',{name:/External coding agents/}).click();await shot('agents');
 await page.getByRole('button',{name:'Back to connections'}).click();
 await page.getByRole('button',{name:/MCP tools/}).click();await shot('mcp');
 await page.getByRole('button',{name:'Close AI Connections'}).click();
 await page.getByRole('button',{name:'Project Options'}).click(); await shot('project-management');
 await page.goto(origin+'/#/home/import'); await page.getByRole('heading',{name:/Import/}).first().waitFor();await shot('import');
 await page.close();
}
await browser.close();
