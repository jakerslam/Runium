import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const phase = process.argv[2];
if (!["before","after"].includes(phase)) throw new Error("Pass before or after");
const dir = "docs/quality/evidence/home-visual-refinement";
await mkdir(dir,{recursive:true});
const browser = await chromium.launch();
try {
  for (const theme of ["light","dark"]) for (const [size,width,height] of [["desktop",1440,900],["laptop",1024,768],["mobile",390,844]]) {
    const context = await browser.newContext({viewport:{width,height},colorScheme:theme});
    await context.addInitScript(({theme})=>{
      localStorage.setItem("runium:theme:v1",JSON.stringify({app:theme,editor:"match",terminal:"match"}));
      const projects=["Portfolio","Python tools","React dashboard"].map((name,i)=>({id:"refine-"+i,name,packages:[],files:[{id:"html-"+i,name:"index.html",lang:"html",content:"<!doctype html><html><body style='margin:0;background:#182538;color:#e8efff;font:20px system-ui;padding:36px'><p style='color:#91baff'>PROJECT STUDY</p><h1>"+name+"</h1><div style='height:50px;background:#375780;border-radius:8px'></div></body></html>"}]}));
      localStorage.setItem("lycium_code_sandbox_projects_v1",JSON.stringify(projects));
    },{theme});
    const page=await context.newPage();
    for (const name of ["overview","library","development","import","templates","integrations","settings","trash"]) {
      await page.goto("http://127.0.0.1:53724/#/home/"+name);
      await page.getByRole("heading",{level:1}).first().waitFor();
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(450);
      await page.screenshot({path:`${dir}/${phase}-${theme}-${size}-${name}.jpg`,quality:72});
    }
    await context.close();
  }
} finally { await browser.close(); }
