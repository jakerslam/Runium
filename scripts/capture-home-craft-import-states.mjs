import { chromium } from "@playwright/test";
const browser = await chromium.launch();
for (const theme of ["light","dark"]) {
  const context = await browser.newContext({viewport:{width:1440,height:900},colorScheme:theme});
  await context.addInitScript(theme => localStorage.setItem("runium:theme:v1",JSON.stringify({app:theme,editor:"match",terminal:"match"})),theme);
  const page = await context.newPage();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route("https://api.github.com/repos/example/demo", async route => {
    await gate;
    await route.fulfill({status:403,contentType:"application/json",body:'{"message":"Forbidden"}'});
  });
  await page.goto((process.env.AFTER_URL || "http://127.0.0.1:5581")+"/#/home/github");
  await page.getByLabel("Repository URL").fill("https://github.com/example/demo");
  await page.getByRole("button",{name:"Load branches"}).click();
  await page.getByRole("button",{name:"Loading branches…"}).waitFor();
  await page.screenshot({path:"docs/quality/evidence/home-craft-finish/"+theme+"-import-loading.jpg",type:"jpeg",quality:80});
  release();
  await page.getByText(/GitHub denied access/).waitFor();
  await page.screenshot({path:"docs/quality/evidence/home-craft-finish/"+theme+"-import-error.jpg",type:"jpeg",quality:80});
  await context.close();
}
await browser.close();
