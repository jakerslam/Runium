import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";

const [base, phase] = process.argv.slice(2);
if (!base || !["before", "after"].includes(phase)) throw new Error("Pass a URL and before or after.");
const output = "docs/quality/evidence/home-workspace-craftsmanship";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const measurements = [];
const pages = ["overview", "library", "development", "import", "templates", "integrations", "trash", "settings"];
try {
  for (const theme of ["light", "dark"]) for (const size of ["wide", "laptop", "narrow", "mobile"]) for (const populated of [false, true]) {
    const viewport = { wide: {width:1600,height:1000}, laptop: {width:1280,height:800}, narrow: {width:900,height:760}, mobile: {width:390,height:844} }[size];
    const context = await browser.newContext({ viewport, colorScheme: theme });
    await context.addInitScript(({theme,populated}) => {
      if (localStorage.getItem("home-craft-seed")) return;
      localStorage.setItem("runium:theme:v1", JSON.stringify({app:theme,editor:"match",terminal:"match"}));
      if (populated) {
        const projects = ["Portfolio", "Market dashboard", "Python utilities", "Landing page", "Data explorer", "Design system"].map((name,i) => ({
          id:"craft-"+i, name, packages:[], files:[{id:"html-"+i,name:"index.html",lang:"html",content:"<!doctype html><html><head><style>body{font:16px system-ui;background:#eef2f7;color:#25344a;padding:24px}h1{font-size:30px}section{background:white;padding:20px;border-radius:8px}</style></head><body><h1>"+name+"</h1><section>Project overview</section></body></html>"}]
        }));
        localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify(projects));
        localStorage.setItem("runium:library:metadata:v1", JSON.stringify({projects:Object.fromEntries(projects.map((p,i)=>[p.id,{favorite:i===0,collection:i<3?"Launch":"Experiments",opened:Date.now()-i*86400000,modified:Date.now()-i*86400000}])),collections:["Launch","Experiments"]}));
        const now=new Date().toISOString();
        localStorage.setItem("runium:coordination:local:v1",JSON.stringify({version:1,revision:1,tasks:[["Review navigation","in_progress","high"],["Verify preview","ready","medium"],["Resolve blocker","blocked","high"]].map(([title,status,priority],i)=>({id:"task-"+i,projectId:"craft-0",title,status,priority,description:"",intendedScope:{files:[],directories:[],domains:[],excluded:[]},dependencies:[],acceptanceCriteria:[],blockers:[],source:"local",revision:1,createdAt:now,updatedAt:now}))}));
      }
      localStorage.setItem("home-craft-seed","1");
    }, {theme,populated});
    const page = await context.newPage();
    for (const name of (process.env.HOME_CRAFT_INTERACTIONS_ONLY ? [] : pages)) {
      const start = performance.now();
      await page.goto(base.replace(/\/$/,"") + "/#/home/" + name);
      await page.getByRole("heading",{level:1}).first().waitFor();
      const readyMs = Math.round(performance.now()-start);
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(350);
      const label=[phase,theme,size,populated?"populated":"empty",name].join("-");
      await page.screenshot({path:output+"/"+label+".jpg",type:"jpeg",quality:75});
      measurements.push({theme,size,populated,page:name,readyMs});
    }
    if (size==="wide" && populated) {
      await page.goto(base.replace(/\/$/,"")+"/#/home/overview");
      for (const [label,button] of [["feedback","Feedback"],["create","New project"],["profile",null]]) {
        try {
          const trigger = button ? page.getByRole("button",{name:button,exact:true}).first() : page.locator(".home-profile-trigger");
          await trigger.click({timeout:2500});
          await page.screenshot({path:output+"/"+[phase,theme,label].join("-")+".jpg",type:"jpeg",quality:80});
          await page.keyboard.press("Escape");
          await page.goto(base.replace(/\/$/,"")+"/#/home/overview");
        } catch { /* optional controls may use different accessible names */ }
      }
      const menu=page.getByRole("button",{name:/Actions for Portfolio/});
      if (await menu.count()) {
        await menu.first().click();
        await page.screenshot({path:output+"/"+phase+"-"+theme+"-project-menu.jpg",type:"jpeg",quality:80});
      }
    }
    await context.close();
  }
  if (!process.env.HOME_CRAFT_INTERACTIONS_ONLY) await writeFile(output+"/"+phase+"-readiness.json",JSON.stringify(measurements,null,2)+"\n");
} finally { await browser.close(); }
