import { expect, test } from "@playwright/test";
import { createServer, type ViteDevServer } from "vite";

test("home invitation is temporary until the next home reload", async ({ page }) => {
  await page.goto("/");
  const invitation = page.getByRole("dialog", { name: "Welcome to Runium" });
  await expect(invitation).toBeVisible();
  await expect(invitation).toContainText("By Protheus Labs");
  await expect(invitation).toContainText("Clearing browser data may delete your projects");
  await expect(invitation.getByRole("button", { name: "Continue locally" })).toBeFocused();
  await invitation.getByRole("button", { name: "Continue locally" }).click();
  await expect(invitation).toHaveCount(0);
  await page.getByRole("navigation", { name: "Home navigation" }).getByRole("button", { name: "Library" }).click();
  await page.getByRole("navigation", { name: "Home navigation" }).getByRole("button", { name: "Overview" }).click();
  await expect(invitation).toHaveCount(0);
  await page.reload();
  await expect(invitation).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(invitation).toHaveCount(0);
});

test("direct workspace and project reload do not invite sign-in", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("dialog", { name: "Welcome to Runium" })).toHaveCount(0);
  await page.goto("/#/studio/local-project");
  await expect(page.getByRole("dialog", { name: "Welcome to Runium" })).toHaveCount(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`invitation is usable on mobile in ${colorScheme} mode`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    const dialog = page.getByRole("dialog", { name: "Welcome to Runium" });
    await expect(dialog).toBeVisible();
    const box = (await dialog.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    await dialog.getByRole("button", { name: "Continue locally" }).click();
    await expect(page.getByRole("button", { name: "Create project", exact: true })).toBeVisible();
  });
}

test.describe("configured account restoration", () => {
  let server: ViteDevServer;
  let origin: string;
  const envKeys = ["VITE_RUNIUM_AUTH_ENABLED", "VITE_RUNIUM_AUTH_URL", "VITE_RUNIUM_AUTH_PUBLISHABLE_KEY"] as const;
  const previous = envKeys.map(key => process.env[key]);
  test.beforeAll(async () => {
    process.env.VITE_RUNIUM_AUTH_ENABLED = "true";
    process.env.VITE_RUNIUM_AUTH_URL = "https://example.supabase.co";
    process.env.VITE_RUNIUM_AUTH_PUBLISHABLE_KEY = "sb_publishable_test";
    server = await createServer({ cacheDir: "node_modules/.vite-home-auth-test", server: { host: "127.0.0.1", port: 0 } });
    await server.listen();
    const address = server.httpServer!.address();
    if (!address || typeof address === "string") throw new Error("No test server address");
    origin = "http://127.0.0.1:" + address.port;
  });
  test.afterAll(async () => {
    await server?.close();
    envKeys.forEach((key, i) => { if (previous[i] === undefined) delete process.env[key]; else process.env[key] = previous[i]; });
  });

  test("restored session never shows the invitation", async ({ page }) => {
    const user = { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated",
      email: "test@example.com", app_metadata: { provider: "google" }, user_metadata: { full_name: "Test Developer" },
      identities: [{ provider: "google", identity_data: {} }], created_at: "2026-01-01T00:00:00Z" };
    const token = [Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url"),
      Buffer.from(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url"), "signature"].join(".");
    await page.addInitScript(({ user, token }) => {
      const observer = new MutationObserver(() => {
        if (document.querySelector('dialog[open][aria-labelledby="account-dialog-title"]')) {
          document.documentElement.dataset.invitationShown = "true";
        }
      });
      observer.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] });
      localStorage.setItem("runium:account:session:v1", JSON.stringify({ access_token: token, refresh_token: "test-refresh",
        token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user }));
      sessionStorage.setItem("runium:profile:setup-skipped:" + user.id, "true");
    }, { user, token });
    await page.route("https://example.supabase.co/**", async route => {
      const path = new URL(route.request().url()).pathname;
      await route.fulfill({ status: 200, contentType: "application/json",
        body: JSON.stringify(path.endsWith("/user") ? user : []) });
    });
    await page.goto(origin);
    await expect(page.getByRole("button", { name: "Test Developer" })).toBeVisible({ timeout: 15000 });
    expect(await page.locator("html").getAttribute("data-invitation-shown")).toBeNull();
    await page.getByRole("button", { name: "Test Developer" }).click();
    await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Welcome to Runium" })).toHaveCount(0);
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page.getByRole("dialog", { name: "Welcome to Runium" })).toHaveCount(0);
  });

  test("expired session offers local continuation", async ({ page }) => {
    const user = { id: "00000000-0000-4000-8000-000000000002", aud: "authenticated", app_metadata: {}, user_metadata: {} };
    const token = [Buffer.from('{"alg":"HS256"}').toString("base64url"), Buffer.from('{"sub":"test"}').toString("base64url"), "signature"].join(".");
    await page.addInitScript(({ user, token }) => localStorage.setItem("runium:account:session:v1", JSON.stringify({
      access_token: token, refresh_token: "test-refresh", token_type: "bearer", expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600, user,
    })), { user, token });
    await page.route("https://example.supabase.co/**", route => route.fulfill({ status: 401,
      contentType: "application/json", body: JSON.stringify({ message: "Session expired" }) }));
    await page.goto(origin);
    const dialog = page.getByRole("dialog", { name: "Welcome to Runium" });
    await expect(dialog).toBeVisible({ timeout: 15000 });
    await dialog.getByRole("button", { name: "Continue locally" }).click();
    await expect(page.getByRole("button", { name: "Create project", exact: true })).toBeVisible();
  });

  test("local projects survive sign-in and sign-out", async ({ page }) => {
    const user = { id: "00000000-0000-4000-8000-000000000003", aud: "authenticated", role: "authenticated",
      email: "test@example.com", app_metadata: { provider: "google" }, user_metadata: { full_name: "Test Developer" },
      identities: [{ provider: "google", identity_data: {} }], created_at: "2026-01-01T00:00:00Z" };
    const token = [Buffer.from('{"alg":"HS256"}').toString("base64url"), Buffer.from('{"sub":"test"}').toString("base64url"), "signature"].join(".");
    await page.route("https://example.supabase.co/**", route => route.fulfill({ status: 200,
      contentType: "application/json", body: JSON.stringify(new URL(route.request().url()).pathname.endsWith("/user") ? user : []) }));
    await page.goto(origin);
    await page.getByRole("button", { name: "Continue locally" }).click();
    await page.getByRole("button", { name: "Create project", exact: true }).click();
    await page.getByLabel("Project name").fill("Private local project");
    await page.getByRole("dialog").getByRole("button", { name: "Create project" }).click();
    await expect(page).toHaveURL(/#\/studio\//);
    await page.getByRole("link", { name: "Runium", exact: true }).click();
    await page.addInitScript(({ user, token }) => {
      localStorage.setItem("runium:account:session:v1", JSON.stringify({ access_token: token, refresh_token: "test-refresh",
        token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user }));
      sessionStorage.setItem("runium:profile:setup-skipped:" + user.id, "true");
    }, { user, token });
    await page.reload();
    await page.getByRole("button", { name: "Test Developer" }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await page.getByRole("navigation", { name: "Home navigation" }).getByRole("button", { name: "Library" }).click();
    await expect(page.getByText("Private local project", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Welcome to Runium" })).toHaveCount(0);
  });

  test("cancelled OAuth still permits local development", async ({ page }) => {
    await page.route("https://example.supabase.co/auth/v1/authorize**", route => route.fulfill({
      status: 302, headers: { location: origin + "/?runium_auth=callback&error=access_denied" },
    }));
    await page.goto(origin);
    const dialog = page.getByRole("dialog", { name: "Welcome to Runium" });
    await dialog.getByRole("button", { name: "Continue with Google" }).click();
    await expect(dialog.getByRole("status")).toContainText(/cancelled|could not be completed/i);
    await dialog.getByRole("button", { name: "Continue locally" }).click();
    await expect(page.getByRole("button", { name: "Create project", exact: true })).toBeVisible();
  });
});
