import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@supabase/supabase-js";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(), exchange: vi.fn(), signIn: vi.fn(), signOut: vi.fn(),
  listen: vi.fn(), createClient: vi.fn(), rpc: vi.fn(), link: vi.fn(),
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
    mocks.createClient.mockReturnValue({ rpc: mocks.rpc, auth: { getUser: mocks.getUser, exchangeCodeForSession: mocks.exchange,
      signInWithOAuth: mocks.signIn, linkIdentity: mocks.link, signOut: mocks.signOut, onAuthStateChange: mocks.listen } });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it("saves an edited Runium name and connects another provider to the verified account", async () => {
    const a = await import("./runiumAccount");
    const googleUser: User = { ...user("account-a"), identities: [{ identity_id: "g", id: "g", user_id: "account-a", provider: "google", identity_data: {} }] };
    local.setItem(a.ACCOUNT_SESSION_KEY, "{}");
    mocks.getUser.mockResolvedValue({ data: { user: googleUser }, error: null });
    await a.initializeRuniumAccount();
    const account = a.accountFromUser(googleUser);
    mocks.rpc.mockResolvedValueOnce({ data: [{ username: "ada-dev", display_name: "Ada", avatar_url: null, created_at: "2025-01-01" }], error: null });
    await a.saveRuniumProfile("ada-dev", account, " Ada ");
    expect(mocks.rpc).toHaveBeenCalledWith("save_runium_profile", expect.objectContaining({ p_display_name: "Ada" }));
    mocks.link.mockResolvedValue({ error: null });
    await a.connectRuniumProvider("github");
    expect(mocks.link).toHaveBeenCalledWith({ provider: "github", options: {
      redirectTo: "https://runium.vercel.app/?runium_auth=callback", scopes: "read:user",
    } });
    expect(session.getItem("runium:account:link:v1")).toBe("true");
  });
  it("uses Google identity details as the default account and published profile information", async () => {
    const a = await import("./runiumAccount");
    const googleUser: User = {
      ...user("google-account"), email: "ada@example.com",
      user_metadata: { full_name: "Ada Lovelace", name: "Ada Lovelace", picture: "https://lh3.googleusercontent.com/a/photo" },
      identities: [{ identity_id: "google-id", id: "google-id", user_id: "google-account", provider: "google", identity_data: {} }],
    };
    const account = a.accountFromUser(googleUser);
    expect(account).toMatchObject({ displayName: "Ada Lovelace", email: "ada@example.com",
      avatarUrl: "https://lh3.googleusercontent.com/a/photo", providers: ["google"] });
    local.setItem(a.ACCOUNT_SESSION_KEY, "{}");
    mocks.getUser.mockResolvedValue({ data: { user: googleUser }, error: null });
    await a.initializeRuniumAccount();
    mocks.rpc.mockResolvedValueOnce({ data: [{ username: "ada-dev", display_name: "Ada Lovelace", avatar_url: account.avatarUrl, created_at: "2025-01-01" }], error: null });
    await a.saveRuniumProfile("ada-dev", account);
    expect(mocks.rpc).toHaveBeenCalledWith("save_runium_profile", {
      p_username: "ada-dev", p_display_name: "Ada Lovelace", p_avatar_url: "https://lh3.googleusercontent.com/a/photo",
    });
  });
  it("recovers Google photos from identity data and keeps distinct safe fallbacks", async () => {
    const a = await import("./runiumAccount");
    const googleUser: User = { ...user("google-account"), user_metadata: {}, identities: [{
      identity_id: "google-id", id: "google-id", user_id: "google-account", provider: "google",
      identity_data: { picture: "https://lh3.googleusercontent.com/a/photo" },
    }] };
    expect(a.accountFromUser(googleUser)).toMatchObject({ avatarUrl: "https://lh3.googleusercontent.com/a/photo",
      avatarUrls: ["https://lh3.googleusercontent.com/a/photo"] });
    const account = a.accountFromUser({ ...googleUser, user_metadata: {
      picture: "https://lh3.googleusercontent.com/a/primary", avatar_url: "https://lh3.googleusercontent.com/a/alternate",
    } });
    expect(account.avatarUrls).toEqual(["https://lh3.googleusercontent.com/a/primary", "https://lh3.googleusercontent.com/a/alternate", "https://lh3.googleusercontent.com/a/photo"]);
  });
  it("validates Runium handles and only publishes for a verified account", async () => {
    const a = await import("./runiumAccount");
    expect(a.normalizeRuniumUsername(" @Ada_Dev ")).toBe("ada_dev");
    expect(a.publicProfilePath("Ada-Dev", "/Runium/")).toBe("/Runium/@ada-dev");
    for (const value of ["ab", "-ada", "ada-", "ada/dev", "a".repeat(31), "ada@example.com"]) {
      expect(a.normalizeRuniumUsername(value)).toBeNull();
    }
    const account = a.accountFromUser(user("account-a"));
    await expect(a.saveRuniumProfile("ada-dev", account)).rejects.toThrow();
    expect(mocks.rpc).not.toHaveBeenCalled();
    local.setItem(a.ACCOUNT_SESSION_KEY, "{}");
    mocks.getUser.mockResolvedValue({ data: { user: user("account-a") }, error: null });
    await a.initializeRuniumAccount();
    mocks.rpc.mockResolvedValueOnce({ data: [{ username: "ada-dev", display_name: "account-a", avatar_url: null, created_at: "2025-01-01" }], error: null });
    expect(await a.saveRuniumProfile("ada-dev", account)).toMatchObject({ username: "ada-dev", displayName: "account-a" });
    expect(mocks.rpc).toHaveBeenCalledWith("save_runium_profile", { p_username: "ada-dev", p_display_name: "account-a", p_avatar_url: null });
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: "23505" } });
    await expect(a.saveRuniumProfile("taken", account)).rejects.toThrow("already taken");
  });
  it("maps provider profile details without accepting arbitrary avatar destinations", async () => {
    const a = await import("./runiumAccount");
    const account = a.accountFromUser({ ...user("account"), email: "ada@example.com", user_metadata: {
      full_name: " Ada Lovelace ", user_name: "ada-dev", avatar_url: "https://avatars.githubusercontent.com/u/123?v=4",
    } });
    expect(account).toMatchObject({ displayName: "Ada Lovelace", email: "ada@example.com", username: "ada-dev",
      avatarUrl: "https://avatars.githubusercontent.com/u/123?v=4" });
    expect(a.safeAccountAvatarUrl("https://lh3.googleusercontent.com/a/photo")).toBeTruthy();
    for (const url of ["http://avatars.githubusercontent.com/u/1", "https://googleusercontent.com.evil.test/a",
      "https://user@avatars.githubusercontent.com/u/1", "data:image/png;base64,AAAA", "https://127.0.0.1/a"]) {
      expect(a.safeAccountAvatarUrl(url)).toBeUndefined();
    }
    expect(a.accountFromUser(user("account")).avatarUrl).toBeUndefined();
  });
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
  it("lands verified sign-ins on the homepage and restores the previous page on failure", async () => {
    vi.stubGlobal("location", new URL("https://runium.vercel.app/?runium_auth=callback&code=test"));
    session.setItem("runium:account:return:v1", "#/home/settings/profile");
    mocks.exchange.mockResolvedValue({ error: null });
    mocks.getUser.mockResolvedValue({ data: { user: user("account-a") }, error: null });
    const a = await import("./runiumAccount");
    await a.initializeRuniumAccount();
    expect(a.associateLocalProfile("local", "account-a")).toBe(true);
    expect(history.replaceState).toHaveBeenLastCalledWith(null, "", "/");
    expect(session.getItem("runium:account:return:v1")).toBeNull();
  });
  it("returns to the previous page when the code exchange fails", async () => {
    vi.stubGlobal("location", new URL("https://runium.vercel.app/?runium_auth=callback&code=test"));
    session.setItem("runium:account:return:v1", "#/home/settings/profile");
    mocks.exchange.mockResolvedValue({ error: { message: "expired" } });
    const a = await import("./runiumAccount");
    await a.initializeRuniumAccount();
    expect(history.replaceState).toHaveBeenLastCalledWith(null, "", "/#/home/settings/profile");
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
