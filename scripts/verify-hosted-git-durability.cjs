const { createRequire } = require("module");
const req = createRequire(process.cwd() + "/package.json");
const { chromium, expect } = req("@playwright/test");
const fs = require("fs"),
  os = require("os"),
  path = require("path"),
  { execFileSync } = require("child_process");
(async () => {
  const browser = await chromium.launch(),
    results = [];
  try {
    for (const url of [
      "https://runium.vercel.app/",
      "https://jakerslam.github.io/Runium/",
    ]) {
      const ctx = await browser.newContext({ acceptDownloads: true }),
        p = await ctx.newPage();
      await p.goto(url);
      await p.getByRole("button", { name: "Settings", exact: true }).click();
      await p.getByRole("button", { name: "Application", exact: true }).click();
      const identity = (await p.locator("body").innerText())
        .split("About Runium")
        .at(-1);
      await p.getByRole("button", { name: "← Back to app" }).click();
      await p
        .getByRole("button", { name: "Create project", exact: true })
        .click();
      await p.getByRole("textbox").fill("Durability hosted smoke");
      await p
        .getByRole("button", { name: "Create project", exact: true })
        .last()
        .click();
      await expect(p.locator(".cm-content").first()).toBeVisible();
      const pro = p.getByRole("button", { name: "Pro Dev", exact: true });
      if ((await pro.getAttribute("aria-pressed")) !== "true")
        await pro.click();
      const panel = p.getByRole("region", { name: "Local Git" });
      const view = p
        .getByRole("toolbar", { name: "Workspace views" })
        .getByRole("button", { name: "Git", exact: true });
      await expect(view).toBeVisible();
      if ((await view.getAttribute("aria-pressed")) !== "true")
        await view.click();
      await expect(panel).toBeVisible();
      await panel
        .getByRole("button", { name: "Initialize local repository" })
        .click();
      const stage = async () => {
        await expect(panel.getByRole("checkbox").first()).toBeVisible();
        for (const c of await panel.getByRole("checkbox").all())
          await c.check();
        await panel
          .getByRole("button", { name: "Stage selected", exact: true })
          .click();
      };
      const commit = async (message) => {
        await panel.getByLabel("Commit message").fill(message);
        await panel.getByRole("button", { name: "✓ Commit" }).click();
        await expect(
          panel.getByText(/Committed [a-f0-9]{40} · saved locally/),
        ).toBeVisible();
      };
      await stage();
      await panel.getByText("Commit identity").click();
      await panel.getByLabel("Author").fill("Durability smoke");
      await panel.getByLabel("Email").fill("smoke@example.invalid");
      await commit("Baseline");
      const editor = p.locator(".cp-editor-pane .cm-content").first();
      await editor.click();
      await editor.press("ControlOrMeta+a");
      await p.keyboard.insertText("<h1>Budget updated</h1>");
      await panel
        .getByRole("button", { name: "Refresh working tree" })
        .first()
        .click();
      await stage();
      await commit("Budget update");
      await p.reload();
      await expect(p.locator(".cm-content").first()).toBeVisible();
      if ((await pro.getAttribute("aria-pressed")) !== "true")
        await pro.click();
      await expect(view).toBeVisible();
      if ((await view.getAttribute("aria-pressed")) !== "true")
        await view.click();
      await expect(panel).toBeVisible();
      await panel.getByRole("button", { name: "Show history" }).click();
      await expect(panel).toContainText("Budget update");
      await expect(panel).toContainText("Baseline");
      await panel.getByLabel("More source control actions").click();
      const dl = p.waitForEvent("download");
      await panel
        .getByRole("button", { name: "Export local Git archive" })
        .click();
      const download = await dl;
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "runium-hosted-"));
      try {
        await download.saveAs(dir + "/repo.zip");
        execFileSync("unzip", ["-q", dir + "/repo.zip", "-d", dir + "/repo"]);
        const git = (...args) =>
          execFileSync("git", ["-C", dir + "/repo", ...args], {
            encoding: "utf8",
          }).trim();
        const log = git("log", "--format=%s").split("\n"),
          head = git("rev-parse", "HEAD"),
          branch = git("branch", "--show-current"),
          source = git("show", "HEAD:index.html");
        git("checkout-index", "--all");
        const status = git("status", "--porcelain");
        git("fsck", "--full");
        if (
          JSON.stringify(log) !==
            JSON.stringify(["Budget update", "Baseline"]) ||
          branch !== "main" ||
          !source.includes("Budget updated") ||
          status
        )
          throw Error("Git validation failed");
        results.push({
          url,
          identity: identity.trim(),
          browser: browser.version(),
          immediateReload: true,
          log,
          head,
          branch,
          sourceVerified: true,
          cleanStatus: true,
          fsck: true,
        });
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
    if (process.env.RUNIUM_HOSTED_RESULTS)
      fs.writeFileSync(
        process.env.RUNIUM_HOSTED_RESULTS,
        JSON.stringify(results, null, 2) + "\n",
      );
    console.log(JSON.stringify(results, null, 2));
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
