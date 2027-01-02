import { expect, test } from "@playwright/test";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

test("floating agent shares the active Vibe session without repeating inference", async ({ page }) => {
  let release!: () => void;
  const hold = new Promise<void>(resolve => { release = resolve; });
  let requests = 0;
  await installVibeProviderMock(page, async route => {
    requests++;
    await hold;
    return route.fulfill({ contentType: "text/event-stream", body: vibeEventStream("Shared response") });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByLabel("Message Runium").fill("Explain this project");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect.poll(() => requests).toBe(1);
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: /Open Runium agent/ }).click();
  const floating = page.getByRole("region", { name: "Floating agent" });
  await expect(floating).toBeVisible();
  await expect(floating.getByRole("button", { name: "Stop generation" })).toBeVisible();
  await expect(floating).toContainText("Explain this project");
  await floating.getByRole("button", { name: "Minimize agent" }).click();
  release();
  await expect(page.getByRole("button", { name: /Open Runium agent.*completed/ })).toBeVisible();
  await page.getByRole("button", { name: /Open Runium agent/ }).click();
  await expect(floating).toContainText("Shared response");
  await floating.getByLabel("Message Runium").fill("Follow up");
  await floating.getByRole("button", { name: "Send message" }).click();
  await expect.poll(() => requests).toBe(2);
  await floating.getByRole("button", { name: "Open Vibe Code" }).click();
  await expect(page.getByRole("region", { name: "Vibe Code workspace" })).toBeVisible();
  await expect(page.locator(".rn-vibe-message.is-user")).toHaveCount(2);
  await expect(page.locator(".rn-vibe-message.is-assistant")).toHaveCount(2);
  expect(requests).toBe(2);
});

for (const width of [390, 1440]) {
  test(`floating agent opens in Simple Dev at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
    await page.getByRole("button", { name: /Open Runium agent/ }).click();
    const floating = page.getByRole("region", { name: "Floating agent" });
    await expect(floating).toBeVisible();
    await expect(floating).toContainText("Simple Dev");
    await floating.getByLabel("Message Runium").fill("Draft question");
    await floating.getByRole("button", { name: "Minimize agent" }).click();
    await page.getByRole("button", { name: /Open Runium agent/ }).click();
    await expect(floating.getByLabel("Message Runium")).toHaveValue("Draft question");
  });
}

test("streaming and proposal approval survive switching into the floating agent", async ({ page }) => {
  await installVibeProviderMock(page);
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      let action = "";
      try { action = JSON.parse(String(init?.body ?? "{}")).action; } catch { /* Pass through. */ }
      if (String(input) !== "/api/vibe" || action !== "chat") return original(input, init);
      const frame = (value: unknown) => new TextEncoder().encode("data: " + JSON.stringify(value) + "\n\n");
      return new Response(new ReadableStream({ start(controller) {
        controller.enqueue(frame({ type: "text", text: "Preparing a change." }));
        (window as Window & { finishAgentFixture?: () => void }).finishAgentFixture = () => {
          controller.enqueue(frame({ type: "text", text: '\n\n{"changes":[{"op":"write","path":"notes.txt","content":"Hello from agent"}]}' }));
          controller.enqueue(frame({ type: "done" })); controller.close();
        };
      } }), { headers: { "Content-Type": "text/event-stream" } });
    };
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByLabel("Message Runium").fill("Create notes");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Preparing a change.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await page.getByRole("button", { name: /Open Runium agent/ }).click();
  const floating = page.getByRole("region", { name: "Floating agent" });
  await expect(floating.getByText("Preparing a change.", { exact: true })).toBeVisible();
  await page.evaluate(() => (window as Window & { finishAgentFixture?: () => void }).finishAgentFixture?.());
  const review = floating.getByRole("region", { name: "Review proposed changes" });
  await expect(review).toBeVisible();
  await review.getByText("notes.txt", { exact: false }).first().click();
  await review.getByRole("button", { name: "Accept", exact: true }).click();
  await expect(review).toHaveCount(0);
  await floating.getByRole("button", { name: "Open Vibe Code" }).click();
  await expect(page.getByText("Reviewed changes")).toBeVisible();
});

test("floating agent attaches a source selection without switching views", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  const editor = page.locator(".cm-content").first();
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await page.getByRole("button", { name: /Open Runium agent/ }).click();
  const floating = page.getByRole("region", { name: "Floating agent" });
  await floating.getByRole("button", { name: "Attach selection" }).click();
  await expect(floating.getByText("selection ·", { exact: false })).toBeVisible();
  await floating.getByRole("button", { name: "Attach selection" }).click();
  await expect(floating.getByText("selection ·", { exact: false })).toHaveCount(1);
  await expect(page.getByRole("region", { name: "Vibe Code workspace" })).toHaveCount(0);
});

test("floating agent attaches Visual Dev selection", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  await page.frameLocator('iframe[title="Visual Dev canvas"]').getByRole("heading", { name: "Counter" }).click({ timeout: 60000 });
  await page.getByRole("button", { name: /Open Runium agent/ }).click();
  const floating = page.getByRole("region", { name: "Floating agent" });
  await floating.getByRole("button", { name: "Attach selection" }).click();
  await expect(floating.getByText("visual ·", { exact: false })).toBeVisible();
});

test("capture floating agent layouts", async ({ page }) => {
  const directory = process.env.RUNIUM_FLOATING_EVIDENCE;
  test.skip(!directory, "Set RUNIUM_FLOATING_EVIDENCE to capture screenshots.");
  const { mkdir } = await import("node:fs/promises");
  await mkdir(directory!, { recursive: true });
  await page.goto("/");
  for (const theme of ["light", "dark"]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(value => localStorage.setItem("runium:theme:v1", JSON.stringify({ app: value, editor: "match", terminal: "match" })), theme);
    await page.goto("/workspace");
    await expect(page.locator(".cp-ide")).toHaveAttribute("data-theme", theme);
    await page.getByRole("button", { name: /Open Runium agent/ }).click();
    await expect(page.getByRole("region", { name: "Floating agent" })).toBeVisible();
    await page.waitForTimeout(500); // Capture after workspace entrance transitions settle.
    await page.screenshot({ path: directory + "/" + theme + ".png", animations: "disabled" });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: directory + "/mobile.png", animations: "disabled" });
});

test("floating agent opening and restoration latency", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  const launcher = page.getByRole("button", { name: /Open Runium agent/ });
  const floating = page.getByRole("region", { name: "Floating agent" });
  await expect(launcher).toBeVisible();
  const samples: number[] = [];
  let layout = { width: "", padding: "" };
  for (let i = 0; i < 4; i++) {
    const start = performance.now();
    await launcher.click();
    await expect(floating).toBeVisible();
    samples.push(Math.round(performance.now() - start));
    layout = await floating.evaluate(el => ({ width: getComputedStyle(el).width, padding: getComputedStyle(el).padding }));
    await floating.getByRole("button", { name: "Minimize agent" }).click();
  }
  await testInfo.attach("opening-latency", { body: JSON.stringify({ samples, layout }), contentType: "application/json" });
  console.log("Floating agent open milliseconds:", samples);
});

test("floating agent preserves its position without growing on reopen", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  const launcher = page.getByRole("button", { name: /Open Runium agent/ });
  const floating = page.getByRole("region", { name: "Floating agent" });
  await launcher.click();
  const before = await floating.boundingBox();
  const handle = await floating.locator(".rn-floating-drag").boundingBox();
  expect(before && handle).toBeTruthy();
  await page.mouse.move(handle!.x + 40, handle!.y + 12);
  await page.mouse.down();
  await page.mouse.move(handle!.x - 60, handle!.y - 38, { steps: 5 });
  await page.mouse.up();
  const moved = await floating.boundingBox();
  expect(moved!.x).toBeLessThan(before!.x - 70);
  await floating.getByRole("button", { name: "Minimize agent" }).click();
  await launcher.click();
  const reopened = await floating.boundingBox();
  expect(reopened!.width).toBeCloseTo(before!.width, 0);
  expect(reopened!.x).toBeCloseTo(moved!.x, 0);
});

test("floating agent can be hidden in preferences", async ({ page }) => {
  await page.goto("/#/home/settings");
  await page.getByRole("button", { name: "Preferences", exact: true }).click();
  const toggle = page.getByRole("checkbox", { name: /Show floating agent/ });
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await page.goto("/workspace");
  await expect(page.getByRole("button", { name: /Open Runium agent/ })).toHaveCount(0);
  await page.goto("/#/home/settings");
  await page.getByRole("button", { name: "Preferences", exact: true }).click();
  await toggle.check();
  await page.goto("/workspace");
  await expect(page.getByRole("button", { name: /Open Runium agent/ })).toBeVisible();
});
