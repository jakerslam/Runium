import { test, expect } from "@playwright/test";
import { createServer, type Server } from "node:http";
import { makeProject } from "../src/components/Utilities/codePlaygroundHelpers";
import { createCodeStudioArtifact } from "../src/components/Utilities/codeStudioArtifact";
import { encodeStudioShare } from "../src/runtime/codeStudioShare";

let host: Server;
let hostUrl: string;
const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";

test.beforeAll(async () => {
  host = createServer((_request, response) => {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end('<!doctype html><html><head><title>External classroom</title></head><body><main id="examples"></main></body></html>');
  });
  await new Promise<void>(resolve => host.listen(0, "127.0.0.1", resolve));
  const address = host.address();
  if (!address || typeof address === "string") throw new Error("External host did not start");
  hostUrl = `http://127.0.0.1:${address.port}`;
});

test.afterAll(async () => {
  await new Promise<void>((resolve, reject) => host.close(error => error ? reject(error) : resolve()));
});

function embedUrl(base: string, mode: "split" | "editable" | "results", title: string, editable: boolean) {
  const project = makeProject(title, "counter");
  project.files = [
    { id: "html", name: "index.html", lang: "html", content: '<h1>' + title + '</h1><img alt="Nested icon" src="./assets/icon.png">' },
    { id: "css", name: "styles.css", lang: "css", content: "h1 { color: teal; }" },
    { id: "image", name: "assets/icon.png", lang: "js", content: png },
  ];
  const artifact = createCodeStudioArtifact(project);
  artifact.mode = mode;
  artifact.permissions.edit = editable;
  artifact.execution.autoRun = true;
  const url = new URL("/embed/code-studio", base);
  url.searchParams.set("view", mode === "editable" ? "editor" : mode);
  url.searchParams.set("file", "styles.css");
  url.searchParams.set("theme", "light");
  url.hash = "code=" + encodeStudioShare(artifact);
  return url.href;
}

test("external classroom embeds preserve presentation, assets and isolation", async ({ page, baseURL }) => {
  if (!baseURL) throw new Error("A Runium base URL is required");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(hostUrl);
  const urls = [
    embedUrl(baseURL, "split", "First example", true),
    embedUrl(baseURL, "results", "Second example", false),
    embedUrl(baseURL, "editable", "Source only", true),
  ];
  await page.evaluate(urls => {
    for (const [index, src] of urls.entries()) {
      const frame = document.createElement("iframe");
      frame.title = "External example " + index;
      frame.src = src;
      frame.style.width = "100%";
      frame.style.height = "400px";
      document.querySelector("#examples")!.append(frame);
    }
  }, urls);
  const first = page.frameLocator('iframe[title="External example 0"]');
  const second = page.frameLocator('iframe[title="External example 1"]');
  const source = page.frameLocator('iframe[title="External example 2"]');
  await expect(first.locator("main.cs-embed")).toHaveAttribute("data-theme", "light");
  await expect(first.getByRole("button", { name: "styles.css" })).toHaveAttribute("aria-pressed", "true");
  await expect(first.locator(".cm-content")).toHaveAttribute("contenteditable", "true");
  await expect(second.locator(".cs-embed-editor")).toHaveCount(0);
  await expect(source.locator('iframe[title="Example result"]')).toHaveCount(0);
  const result = first.frameLocator('iframe[title="Example result"]');
  await expect(result.getByRole("heading", { name: "First example" })).toBeVisible();
  await expect.poll(() => result.getByAltText("Nested icon").evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  await expect(second.frameLocator('iframe[title="Example result"]').getByRole("heading", { name: "Second example" })).toBeVisible();
  await page.reload();
  // Reloading the external host does not expose or overwrite another example's project.
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.evaluate(src => {
    const frame = document.createElement("iframe");
    frame.title = "Reloaded example"; frame.src = src; document.body.append(frame);
  }, urls[0]);
  await expect(page.frameLocator('iframe[title="Reloaded example"]').frameLocator('iframe[title="Example result"]').getByRole("heading", { name: "First example" })).toBeVisible();
});
