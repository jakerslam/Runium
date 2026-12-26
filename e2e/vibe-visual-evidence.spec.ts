import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

// Opt-in visual documentation. Provider responses are deterministic fixtures.
for (const theme of ["light", "dark"] as const) {
  test("Vibe Code visual evidence · " + theme, async ({ page }) => {
    test.skip(!process.env.RUNIUM_VIBE_EVIDENCE, "Set RUNIUM_VIBE_EVIDENCE to an output directory.");
    test.setTimeout(120_000);
    const directory = process.env.RUNIUM_VIBE_EVIDENCE!;
    await mkdir(directory, { recursive: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(value => localStorage.setItem("runium:theme:v1", JSON.stringify({ app: value })), theme);
    let response = "## Project overview\n\nThe application contains a small interface.\n\n```ts\nexport const greeting = 'Hello';\n```";
    let fail = false;
    await installVibeProviderMock(page, route => fail
      ? route.fulfill({ status: 503, json: { error: "Provider temporarily unavailable." } })
      : route.fulfill({ contentType: "text/event-stream", body: vibeEventStream(response) }));
    const shot = async (name: string) => {
      await page.evaluate(async () => {
        await Promise.all(document.getAnimations().filter(animation => animation.effect?.getTiming().iterations !== Infinity).map(animation => animation.finished.catch(() => undefined)));
      });
      await page.screenshot({ path: directory + "/" + theme + "-" + name + ".png" });
    };
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
    const input = page.getByRole("textbox", { name: "Message Runium" });
    await expect(input).toBeVisible();
    await shot("disconnected");
    await connectVibe(page);
    await page.getByRole("button", { name: "Close AI Connections" }).click();
    await shot("connected");
    await page.getByRole("button", { name: "Attach context" }).click();
    await page.getByRole("button", { name: /Attach active file/ }).click();
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await shot("attachment");
    await input.fill("Explain the project");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.locator(".rn-vibe-message.is-assistant")).toContainText("Project overview");
    await shot("conversation");
    response = Array.from({ length: 18 }, (_, i) => "### Section " + (i + 1) + "\n\nReview the relevant source and preserve existing behavior.").join("\n\n");
    await input.fill("Describe the architecture in detail");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.locator(".rn-vibe-message.is-assistant")).toHaveCount(2);
    await shot("long-conversation");
    if (theme === "light") {
      await page.setViewportSize({ width: 1920, height: 900 });
      await page.getByRole("button", { name: "Preview", exact: true }).click();
      for (const width of [680, 820, 1200]) {
        const treatment = await page.addStyleTag({ content: ".rn-vibe { --vibe-reading-width: " + width + "px !important; }" });
        await shot("width-" + width);
        await treatment.evaluate(element => element.remove());
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.getByRole("button", { name: "Preview", exact: true }).click();
    }
    await page.getByRole("button", { name: "New conversation" }).click();
    await shot("sidebar");
    response = 'Review this change. ' + JSON.stringify({ changes: [{ op: "write", path: "notes.txt", content: "A reviewed note.\n" }] });
    await input.fill("Add a project note");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("1 proposed change", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Changes (1)" }).click();
    await shot("change-review");
    for (const [label, file] of [["Preview", "preview"], ["Source", "source"], ["Terminal", "terminal"], ["Progress", "progress"]] as const) {
      await page.getByRole("button", { name: label, exact: true }).click();
      await shot(file);
    }
    await page.getByRole("button", { name: "Changes (1)", exact: true }).click();
    await page.getByRole("button", { name: "Reject", exact: true }).click();
    fail = true;
    await input.fill("Retry this request");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await shot("error");
  });
}
