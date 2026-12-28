import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const output = "docs/quality/evidence/home-craft-finish/";
for (const theme of ["light", "dark"]) {
  const context = await browser.newContext({ viewport: {width:1440,height:900}, colorScheme:theme });
  await context.addInitScript(theme => {
    if (localStorage.getItem("interaction-fixture")) return;
    localStorage.setItem("runium:theme:v1", JSON.stringify({app:theme,editor:"match",terminal:"match"}));
    const projects = ["Portfolio","Launch site","Dashboard"].map((name,i) => ({id:"interaction-"+i,name,packages:[],files:[{id:"html-"+i,name:"index.html",lang:"html",content:"<main><h1>"+name+"</h1></main>"}]}));
    localStorage.setItem("lycium_code_sandbox_projects_v1",JSON.stringify(projects));
    localStorage.setItem("runium:library:metadata:v1",JSON.stringify({projects:{"interaction-0":{collection:"Launch",favorite:true}},collections:["Launch"]}));
    localStorage.setItem("interaction-fixture","1");
  },theme);
  const page = await context.newPage();
  const shot = async name => { await page.waitForTimeout(200); await page.screenshot({path:output+theme+"-interaction-"+name+".jpg",type:"jpeg",quality:80}); };
  await page.goto((process.env.AFTER_URL || "http://127.0.0.1:5581")+"/#/home/library");
  await page.getByRole("button",{name:"Launch",exact:true}).click();
  await shot("folder");
  await page.getByRole("button",{name:"Actions for Portfolio"}).click();
  await shot("project-menu");
  await page.goto((process.env.AFTER_URL || "http://127.0.0.1:5581")+"/#/home/templates");
  await page.getByRole("button",{name:"Preview",exact:true}).first().click();
  await shot("template-preview");
  await page.goto((process.env.AFTER_URL || "http://127.0.0.1:5581")+"/#/home/settings");
  await page.getByRole("searchbox",{name:"Find a setting"}).fill("appearance");
  await shot("settings-search");
  await page.getByRole("button",{name:/Application appearance/}).click();
  await shot("settings-control");
  await page.goto((process.env.AFTER_URL || "http://127.0.0.1:5581")+"/#/home/import");
  await shot("import-sources");
  await context.close();
}
await browser.close();
