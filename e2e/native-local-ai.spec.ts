import { expect, test } from "@playwright/test";

test("Local AI pairs separately, streams selected context and recovers on disconnect", async ({ page }) => {
  const requests: { path: string; body: Record<string, unknown> }[] = [];
  const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type,authorization",
    "access-control-allow-methods": "POST,OPTIONS" };
  await page.route("http://127.0.0.1:43128/**", async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const body = request.postDataJSON() as Record<string, unknown>; requests.push({ path, body });
    if (path === "/pair") return route.fulfill({ headers, json: { token: "a".repeat(64) } });
    if (path === "/models") return route.fulfill({ headers, json: { version: "0.40.25", hardware: {
      platform: "darwin", architecture: "arm64", cores: 11, totalMemory: 18 * 1024 ** 3, freeMemory: 8 * 1024 ** 3, gpu: "unknown"
    }, models: [{ id: "test:1b", size: 1000, digest: "abc", capabilities: ["completion"] }] } });
    if (path === "/chat") return route.fulfill({ headers, contentType: "application/x-ndjson",
      body: '{"message":{"content":"Hello locally."}}\n{"done":true,"prompt_eval_count":4,"eval_count":3}\n' });
    return route.fulfill({ headers, json: { disconnected: true } });
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  await page.getByRole("button", { name: "Back to connections" }).click();
  await page.getByRole("button", { name: /Local models/ }).click();
  await page.getByRole("button", { name: "Enter pairing code" }).click();
  await page.getByLabel("Pairing code", { exact: true }).fill("b".repeat(64));
  await page.getByRole("button", { name: "Connect to Ollama" }).click();
  await page.getByLabel("Installed local model").click();
  await page.getByRole("option", { name: /test:1b/ }).click();
  await page.getByRole("button", { name: "Use local model" }).click();
  await page.getByLabel("Message Runium").fill("Say hello");
  await page.getByLabel("Send message").click();
  await expect(page.locator(".rn-vibe-message.is-assistant")).toContainText("Hello locally.");
  expect(requests.find(r => r.path === "/chat")?.body).toMatchObject({ model: "test:1b" });
  expect(JSON.stringify(requests.find(r => r.path === "/chat")?.body.messages)).toContain("No project files were attached.");
  await page.getByLabel("Attach context").click();
  await page.getByRole("button", { name: /Attach active file/ }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByLabel("Message Runium").fill("Explain the attached file");
  await page.getByLabel("Send message").click();
  await expect(page.locator(".rn-vibe-message.is-assistant")).toHaveCount(2);
  await expect.poll(() => requests.filter(r => r.path === "/chat").length).toBe(2);
  expect(JSON.stringify(requests.filter(r => r.path === "/chat")[1]?.body.messages)).toContain("File ");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.getByRole("button", { name: /Local · test:1b/ }).click();
  await page.getByText("Manage local connection", { exact: true }).click();
  await page.getByRole("button", { name: "Disconnect", exact: true }).click();
  await page.getByLabel("Message Runium").fill("Another message");
  await expect(page.getByLabel("Send message")).toBeDisabled();
});
