import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@supabase/supabase-js";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(), exchange: vi.fn(), signIn: vi.fn(), signOut: vi.fn(),
  listen: vi.fn(), createClient: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: mocks.createClient }));

function storage() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); } };
}
const user = (id: string): User => ({
  id, aud: "authenticated", created_at: "2025-01-01", app_metadata: {},
  user_metadata: { name: id }, identities: [],
});

describe("optional account identity", () => {
  let local: ReturnType<typeof storage>;
  let session: ReturnType<typeof storage>;
  let events: EventTarget;
  beforeEach(() => {
    local = storage();
    session = storage();
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv("VITE_RUNIUM_AUTH_ENABLED", "true");
    vi.stubEnv("VITE_RUNIUM_AUTH_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_RUNIUM_AUTH_PUBLISHABLE_KEY", "sb_publishable_test");
    events = new EventTarget();
    vi.stubGlobal("window", events);
    vi.stubGlobal("localStorage", local);
    vi.stubGlobal("sessionStorage", session);
    vi.stubGlobal("location", new URL("https://runium.vercel.app/"));
    vi.stubGlobal("navigator", { onLine: true });
    vi.stubGlobal("history", { replaceState: vi.fn() });
    vi.stubGlobal("HashChangeEvent", Event);
    mocks.createClient.mockReturnValue({ auth: { getUser: mocks.getUser, exchangeCodeForSession: mocks.exchange,
      signInWithOAuth: mocks.signIn, signOut: mocks.signOut, onAuthStateChange: mocks.listen } });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it("accepts only public client configuration and restricts callback destinations", async () => {
    const a = await import("./runiumAccount");
    expect(a.accountConfiguration("https://abc.supabase.co", "sb_publishable_x")).not.toBeNull();
    for (const url of ["http://abc.supabase.co", "https://abc.supabase.co.evil.test", "https://abc.supabase.co/path", "https://u:p@abc.supabase.co"]) {
      expect(a.accountConfiguration(url, "sb_publishable_x")).toBeNull();
    }
    expect(a.accountConfiguration("https://abc.supabase.co", "sb_secret_x")).toBeNull();
    expect(a.accountCallbackUrl("https://runium.vercel.app", "/Runium/")).toBe("https://runium.vercel.app/Runium/?runium_auth=callback");
    expect(() => a.accountCallbackUrl("https://runium.vercel.app", "//evil.test")).toThrow();
    expect(a.safeAccountReturnHash("#/home/settings/profile")).toBe("#/home/settings/profile");
    expect(a.safeAccountReturnHash("#//evil.test")).toBe("");
  });
  it("requires verified identity for explicit association and never changes the local profile", async () => {
    const a = await import("./runiumAccount");
    local.setItem("runium:local-profile", "preserved");
    local.setItem(a.ACCOUNT_SESSION_KEY, "{}");
    mocks.getUser.mockResolvedValue({ data: { user: user("account-a") }, error: null });
    expect(a.associateLocalProfile("local", "account-a")).toBe(false);
    await a.initializeRuniumAccount();
    expect(a.associateLocalProfile("local", "account-b")).toBe(false);
    expect(a.associateLocalProfile("local", "account-a")).toBe(true);
    expect(a.readAccountAssociation("local", "account-b")).toBe(false);
    expect(local.getItem("runium:local-profile")).toBe("preserved");
    mocks.signOut.mockResolvedValue({ error: null });
    await a.signOutOfRunium();
    expect(a.associateLocalProfile("local", "account-a")).toBe(false);
    expect(local.getItem("runium:local-profile")).toBe("preserved");
  });
  it("handles cancelled callbacks without exchanging a code and scrubs the URL", async () => {
    vi.stubGlobal("location", new URL("https://runium.vercel.app/?runium_auth=callback&error=access_denied"));
    const a = await import("./runiumAccount");
    await a.initializeRuniumAccount();
    expect(history.replaceState).toHaveBeenCalledWith(null, "", "/");
    expect(mocks.exchange).not.toHaveBeenCalled();
    expect(a.associateLocalProfile("local", "account-a")).toBe(false);
  });
  it("fails closed when offline and never associates cached sessions", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    const a = await import("./runiumAccount");
    local.setItem(a.ACCOUNT_SESSION_KEY, "{}");
    await a.initializeRuniumAccount();
    expect(mocks.getUser).not.toHaveBeenCalled();
    expect(a.associateLocalProfile("local", "account-a")).toBe(false);
  });
  it("clears the previous identity while switching accounts and rejects expired sessions", async () => {
    const a = await import("./runiumAccount");
    local.setItem(a.ACCOUNT_SESSION_KEY, "{}");
    mocks.getUser.mockResolvedValueOnce({ data: { user: user("account-a") }, error: null });
    await a.initializeRuniumAccount();
    expect(a.associateLocalProfile("local", "account-a")).toBe(true);
    const listener = mocks.listen.mock.calls[0][0] as (event: string) => void;
    let complete!: (value: unknown) => void;
    mocks.getUser.mockReturnValueOnce(new Promise(resolve => { complete = resolve; }));
    listener("SIGNED_IN");
    expect(a.associateLocalProfile("local", "account-a")).toBe(false);
    await vi.waitFor(() => expect(mocks.getUser).toHaveBeenCalledTimes(2));
    complete({ data: { user: user("account-b") }, error: null });
    await vi.waitFor(() => expect(a.associateLocalProfile("local", "account-b")).toBe(true));
    expect(a.readAccountAssociation("local", "account-a")).toBe(false);
    mocks.getUser.mockResolvedValueOnce({ data: { user: null }, error: { status: 401 } });
    listener("TOKEN_REFRESHED");
    await vi.waitFor(() => expect(mocks.getUser).toHaveBeenCalledTimes(3));
    await Promise.resolve();
    expect(a.associateLocalProfile("local", "account-b")).toBe(false);
  });
  it("waits for a pending callback exchange before signing out", async () => {
    vi.stubGlobal("location", new URL("https://runium.vercel.app/?runium_auth=callback&code=test"));
    let complete!: (value: { error: null }) => void;
    mocks.exchange.mockReturnValue(new Promise(resolve => { complete = resolve; }));
    mocks.signOut.mockResolvedValue({ error: null });
    const a = await import("./runiumAccount");
    const initializing = a.initializeRuniumAccount();
    await vi.waitFor(() => expect(mocks.exchange).toHaveBeenCalled());
    const signingOut = a.signOutOfRunium();
    await Promise.resolve();
    expect(mocks.signOut).not.toHaveBeenCalled();
    complete({ error: null });
    await Promise.all([initializing, signingOut]);
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(a.associateLocalProfile("local", "account-a")).toBe(false);
  });
  it("uses identity-only OAuth and strips provider tokens from persisted sessions", async () => {
    const a = await import("./runiumAccount");
    mocks.signIn.mockResolvedValue({ error: null });
    await a.signInToRunium("github");
    expect(mocks.signIn).toHaveBeenCalledWith({ provider: "github", options: {
      redirectTo: "https://runium.vercel.app/?runium_auth=callback", scopes: "read:user",
    } });
    const options = mocks.createClient.mock.calls[0][2];
    expect(options.auth.flowType).toBe("pkce");
    options.auth.storage.setItem(a.ACCOUNT_SESSION_KEY, JSON.stringify({ access_token: "session", provider_token: "secret", provider_refresh_token: "secret" }));
    expect(JSON.parse(local.getItem(a.ACCOUNT_SESSION_KEY)!)).toEqual({ access_token: "session" });
  });
});
