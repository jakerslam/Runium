import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const output = "docs/quality/evidence/home-workspace-craftsmanship";
const browser = await chromium.launch();
const results = [];
try {
  await mkdir(output, { recursive: true });
  for (const [name, base] of [
    ["vercel", "https://runium.vercel.app/"],
    ["pages", "https://jakerslam.github.io/Runium/"],
    ["candidate", process.env.HOME_CRAFT_URL || "http://127.0.0.1:5632/"],
  ]) {
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    try {
      await page.goto(base, {waitUntil:"domcontentloaded",timeout:30000});
      await page.getByRole("button",{name:"Settings",exact:true}).first().click({timeout:15000});
      await page.getByRole("button",{name:"Application",exact:true}).click({timeout:15000});
      const body = await page.locator("body").innerText();
      await page.goto(base + "#/home/library", {waitUntil:"domcontentloaded"});
      await page.locator('.home-sidebar [aria-current="page"]').first().waitFor({timeout:15000});
      const selected = page.locator('.home-sidebar [aria-current="page"]').first();
      const style = await selected.evaluate(el => {
        const css=getComputedStyle(el);
        return {background:css.backgroundColor,border:css.borderColor,borderWidth:css.borderWidth,outline:css.outlineStyle,boxShadow:css.boxShadow};
      });
      await page.screenshot({path:output+"/identity-"+name+"-library.jpg",type:"jpeg",quality:75});
      results.push({name,base,applicationInfo:body.slice(body.lastIndexOf("Application"),-1).slice(0,3000),selectedStyle:style});
    } catch(error) { results.push({name,base,error:String(error).slice(0,400)}); }
    await page.close();
  }
  await writeFile(output+"/build-identities.json",JSON.stringify(results,null,2)+"\n");
} finally { await browser.close(); }
