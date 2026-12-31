import { useSyncExternalStore, useEffect } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";

export type AccountProvider = "google" | "github";
export interface RuniumAccount {
  id: string;
  displayName: string;
  email?: string;
  username?: string;
  runiumUsername?: string;
  avatarUrl?: string;
  avatarUrls?: string[];
  providers: AccountProvider[];
  createdAt: string;
}
export type AccountState = {
  status: "local" | "loading" | "signing-in" | "verified" | "unverified" | "expired" | "error";
  account: RuniumAccount | null;
  message: string;
};

export const ACCOUNT_SESSION_KEY = "runium:account:session:v1";
const RETURN_KEY = "runium:account:return:v1";
const LINK_KEY = "runium:account:link:v1";
const ASSOCIATION_KEY = "runium:account:association:v1";

export function accountConfiguration(url: string | undefined, key: string | undefined) {
  if (!url || !key || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return null;
  try {
    const parsed = new URL(url);
    const local = ["localhost", "127.0.0.1"].includes(parsed.hostname);
    if (!(parsed.protocol === "https:" && /^[a-z0-9-]+\.supabase\.co$/.test(parsed.hostname)) &&
      !(local && parsed.protocol === "http:")) return null;
    if (parsed.username || parsed.password || parsed.search || parsed.hash || !["", "/"].includes(parsed.pathname)) return null;
    return { url: parsed.origin, key };
  } catch { return null; }
}

export const runiumAccountConfigured = import.meta.env.VITE_RUNIUM_AUTH_ENABLED === "true" && Boolean(accountConfiguration(
  import.meta.env.VITE_RUNIUM_AUTH_URL, import.meta.env.VITE_RUNIUM_AUTH_PUBLISHABLE_KEY,
));

export function accountFromUser(user: User): RuniumAccount {
  const providers = [...new Set((user.identities ?? []).map(identity => identity.provider))]
    .filter((provider): provider is AccountProvider => provider === "google" || provider === "github");
  const metadata = user.user_metadata ?? {};
  const googleIdentity = user.identities?.find(identity => identity.provider === "google")?.identity_data;
  const githubIdentity = user.identities?.find(identity => identity.provider === "github")?.identity_data;
  const name = [metadata.full_name, metadata.name, googleIdentity?.full_name, googleIdentity?.name, githubIdentity?.name]
    .find(value => typeof value === "string" && value.trim());
  const username = typeof metadata.user_name === "string" && /^[a-zA-Z0-9-]{1,39}$/.test(metadata.user_name)
    ? metadata.user_name : undefined;
  const googleOnly = providers.includes("google") && !providers.includes("github");
  const candidates = googleOnly
    ? [metadata.picture, metadata.avatar_url, googleIdentity?.picture, googleIdentity?.avatar_url]
    : [metadata.avatar_url, metadata.picture, githubIdentity?.avatar_url, googleIdentity?.picture, googleIdentity?.avatar_url];
  const avatarUrls = [...new Set(candidates.map(safeAccountAvatarUrl).filter((url): url is string => Boolean(url)))];
  const avatarUrl = avatarUrls[0];
  return { id: user.id, displayName: typeof name === "string" ? name.trim().slice(0, 80) : username ?? "Runium account",
    email: typeof user.email === "string" ? user.email.trim().slice(0, 254) || undefined : undefined,
    username, avatarUrl, avatarUrls, providers, createdAt: user.created_at };
}

// Provider images are loaded directly in the browser. Restrict destinations and
// reject credentials, non-HTTPS URLs and nonstandard ports.
export function safeAccountAvatarUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 2048) return undefined;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || url.username || url.password || url.port ||
      !(host === "avatars.githubusercontent.com" || host === "googleusercontent.com" || host.endsWith(".googleusercontent.com"))) return undefined;
    return url.href;
  } catch { return undefined; }
}

async function resolveAccountAvatarUrl(account: RuniumAccount): Promise<string | undefined> {
  const urls = [...new Set([...(account.avatarUrls ?? []), account.avatarUrl].map(safeAccountAvatarUrl).filter((url): url is string => Boolean(url)))];
  if (typeof Image === "undefined") return urls[0];
  for (const url of urls) {
    const loaded = await new Promise<boolean>(resolve => {
      const image = new Image();
      const finish = (ok: boolean) => { clearTimeout(timer); image.onload = null; image.onerror = null; resolve(ok); };
      const timer = setTimeout(() => finish(false), 3500);
      image.referrerPolicy = "no-referrer";
      image.onload = () => finish(true);
      image.onerror = () => finish(false);
      image.src = url;
    });
    if (loaded) return url;
  }
  return undefined;
}

export interface PublicRuniumProfile {
  username: string;
  displayName: string;
  avatarUrl?: string;
  createdAt: string;
}

export function normalizeRuniumUsername(value: string): string | null {
  const username = value.trim().replace(/^@/, "").toLowerCase();
  return /^[a-z0-9][a-z0-9_-]{1,28}[a-z0-9]$/.test(username) ? username : null;
}

export function publicProfilePath(username: string, basePath: string): string {
  const handle = normalizeRuniumUsername(username);
  if (!handle) throw new Error("Invalid Runium username.");
  return basePath.replace(/\/$/, "") + "/@" + handle;
}

function publicProfileFromRow(row: Record<string, unknown> | undefined): PublicRuniumProfile | null {
  if (!row || typeof row.username !== "string" || normalizeRuniumUsername(row.username) !== row.username ||
    typeof row.display_name !== "string" || typeof row.created_at !== "string") return null;
  return { username: row.username, displayName: row.display_name, avatarUrl: safeAccountAvatarUrl(row.avatar_url), createdAt: row.created_at };
}

export async function loadMyRuniumProfile(): Promise<PublicRuniumProfile | null> {
  const sdk = await client();
  const { data, error } = await sdk.rpc("my_runium_profile");
  if (error) throw new Error("Could not load your Runium profile.");
  return publicProfileFromRow(data?.[0]);
}

export function applyRuniumProfile(accountId: string, profile: PublicRuniumProfile) {
  if (state.status !== "verified" || state.account?.id !== accountId) return;
  savedProfiles.set(accountId, profile);
  update({ ...state, account: withRuniumProfile(state.account, profile) });
}

function withRuniumProfile(account: RuniumAccount, profile: PublicRuniumProfile): RuniumAccount {
  const avatarUrls = [...new Set([profile.avatarUrl, ...(account.avatarUrls ?? [])].filter((url): url is string => Boolean(url)))];
  return { ...account, displayName: profile.displayName, runiumUsername: profile.username,
    avatarUrl: avatarUrls[0] ?? account.avatarUrl, avatarUrls };
}

export async function saveRuniumProfile(username: string, account: RuniumAccount, displayName = account.displayName): Promise<PublicRuniumProfile> {
  const handle = normalizeRuniumUsername(username);
  if (!handle || state.status !== "verified" || state.account?.id !== account.id) throw new Error("Sign in and choose a valid username first.");
  const name = displayName.trim();
  if (!name || name.length > 80) throw new Error("Enter a display name of up to 80 characters.");
  const sdk = await client();
  const avatarUrl = await resolveAccountAvatarUrl(account);
  if (state.status !== "verified" || state.account?.id !== account.id) throw new Error("Sign in again before saving your profile.");
  const { data, error } = await sdk.rpc("save_runium_profile", {
    p_username: handle, p_display_name: name, p_avatar_url: avatarUrl ?? null,
  });
  if (error?.code === "23505") throw new Error("That username is already taken.");
  const profile = publicProfileFromRow(data?.[0]);
  if (error || !profile) throw new Error("Could not save your public profile. Please try again.");
  applyRuniumProfile(account.id, profile);
  return profile;
}

export async function loadPublicRuniumProfile(username: string): Promise<PublicRuniumProfile | null> {
  const handle = normalizeRuniumUsername(username);
  if (!handle) return null;
  const sdk = await client();
  const { data, error } = await sdk.from("runium_profiles").select("username,display_name,avatar_url,created_at").eq("username", handle).maybeSingle();
  if (error) throw new Error("Could not load this profile. Please try again.");
  return publicProfileFromRow(data ?? undefined);
}

export function readAccountAssociation(localId: string, accountId: string): boolean {
  try {
    const value = JSON.parse(localStorage.getItem(ASSOCIATION_KEY) ?? "null") as { localId?: string; accountId?: string } | null;
    return value?.localId === localId && value.accountId === accountId;
  } catch { return false; }
}

// Association is a device preference. No profile or project contents are sent.
export function associateLocalProfile(localId: string, verifiedAccountId: string): boolean {
  if (state.status !== "verified" || state.account?.id !== verifiedAccountId || !localId) return false;
  try {
    localStorage.setItem(ASSOCIATION_KEY, JSON.stringify({ localId, accountId: verifiedAccountId }));
    return true;
  } catch { return false; }
}

export function accountCallbackUrl(origin: string, basePath: string): string {
  const base = new URL(basePath, origin);
  if (base.origin !== origin) throw new Error("Invalid application base.");
  base.search = "";
  base.hash = "";
  base.searchParams.set("runium_auth", "callback");
  return base.href;
}

export function safeAccountReturnHash(hash: string | null): string {
  return hash && /^#\/home\/(overview|library|development|import|templates|integrations|trash|settings)(\/(profile|preferences|connections|workspace|application))?$/.test(hash)
    ? hash : "";
}

let state: AccountState = { status: runiumAccountConfigured ? "loading" : "local", account: null, message: "" };
const savedProfiles = new Map<string, PublicRuniumProfile>();
const listeners = new Set<() => void>();
let clientPromise: Promise<SupabaseClient> | undefined;
let started = false;
let generation = 0;
let signedOut = false;
let pendingExchange: Promise<unknown> | undefined;

function update(next: AccountState) {
  state = next;
  listeners.forEach(listener => listener());
}

function client(): Promise<SupabaseClient> {
  const config = accountConfiguration(import.meta.env.VITE_RUNIUM_AUTH_URL, import.meta.env.VITE_RUNIUM_AUTH_PUBLISHABLE_KEY);
  if (!runiumAccountConfigured || !config) return Promise.reject(new Error("Account sign-in is not configured."));
  if (!clientPromise) {
    clientPromise = import("@supabase/supabase-js").then(({ createClient }) => createClient(config.url, config.key, {
      auth: {
        flowType: "pkce", detectSessionInUrl: false, persistSession: true, autoRefreshToken: true,
        storageKey: ACCOUNT_SESSION_KEY,
        storage: {
          getItem: key => localStorage.getItem(key),
          setItem: (key, value) => {
            // Supabase sessions can include provider tokens. Runium has no use for them.
            if (key === ACCOUNT_SESSION_KEY) {
              try {
                const session = JSON.parse(value) as Record<string, unknown>;
                delete session.provider_token;
                delete session.provider_refresh_token;
                value = JSON.stringify(session);
              } catch { /* SDK may store non-session values under other keys. */ }
            }
            localStorage.setItem(key, value);
          },
          removeItem: key => localStorage.removeItem(key),
        },
      },
    })).catch(error => { clientPromise = undefined; throw error; });
  }
  return clientPromise;
}

async function verifySession() {
  const current = ++generation;
  if (signedOut) return;
  if (!navigator.onLine) {
    update({ status: "unverified", account: null, message: "Offline. Continue locally until your account can be verified." });
    return;
  }
  try {
    const sdk = await client();
    const { data, error } = await sdk.auth.getUser();
    if (current !== generation || signedOut) return;
    if (error || !data.user) {
      const expired = error && (error.status === 401 || error.status === 403 || error.name === "AuthSessionMissingError");
      update({ status: expired ? "expired" : "unverified", account: null,
        message: expired ? "Your session has expired. Sign in again to continue." : "Account verification is unavailable. You can continue locally." });
      return;
    }
    const account = accountFromUser(data.user);
    const profile = savedProfiles.get(account.id);
    update({ status: "verified", account: profile ? withRuniumProfile(account, profile) : account, message: "Signed in to Runium." });
  } catch {
    if (current === generation && !signedOut) update({ status: "unverified", account: null, message: "Account verification is unavailable. You can continue locally." });
  }
}

function listenForAccount(sdk: SupabaseClient) {
  if (started) return;
  started = true;
  sdk.auth.onAuthStateChange((event, session) => {
    // SDK callbacks hold an auth lock. Verify outside that callback.
    if (event === "SIGNED_OUT") {
      generation++;
      update({ status: "local", account: null, message: "Signed out on this device." });
    } else if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || (event === "INITIAL_SESSION" && session)) {
      if (event === "SIGNED_IN" && !processingCallback && !signedOut) {
        generation++;
        update({ status: "loading", account: null, message: "Checking account session." });
      }
      setTimeout(() => { if (!signedOut && !processingCallback) void verifySession(); }, 0);
    }
  });
  window.addEventListener("offline", () => {
    if (signedOut) return;
    generation++;
    update({ status: "unverified", account: null, message: "Offline. Account verification will resume when connected." });
  });
  window.addEventListener("online", () => { if (!signedOut) void verifySession(); });
}

let processingCallback = false;
let initialization: Promise<void> | undefined;
export function initializeRuniumAccount() {
  return initialization ??= initializeAccountSession();
}
async function initializeAccountSession() {
  if (started) return;
  if (!runiumAccountConfigured) {
    const url = new URL(location.href);
    if (url.searchParams.get("runium_auth") === "callback") {
      history.replaceState(null, "", new URL(import.meta.env.BASE_URL, location.origin).pathname);
      update({ status: "error", account: null, message: "Account sign-in is not configured for this deployment." });
    }
    return;
  }
  let hasSession = false;
  try { hasSession = Boolean(localStorage.getItem(ACCOUNT_SESSION_KEY)); } catch { /* storage unavailable */ }
  const url = new URL(location.href);
  const callback = url.searchParams.get("runium_auth") === "callback";
  if (!hasSession && !callback) {
    update({ status: "local", account: null, message: "" });
    return;
  }
  let code: string | null = null;
  let failed = false;
  let returnHash = "";
  let linking = false;
  const restoreCallbackLocation = (hash: string) => {
    history.replaceState(null, "", new URL(import.meta.env.BASE_URL, location.origin).pathname + hash);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  };
  const reportLinkFailure = async () => {
    await verifySession();
    if (state.status === "verified") update({ ...state, message: "Could not connect that provider. It may already belong to another account." });
  };
  if (callback) {
    processingCallback = true;
    code = url.searchParams.get("code");
    failed = url.searchParams.has("error") || url.searchParams.has("error_code");
    try {
      returnHash = safeAccountReturnHash(sessionStorage.getItem(RETURN_KEY));
      linking = sessionStorage.getItem(LINK_KEY) === "true";
      sessionStorage.removeItem(RETURN_KEY); sessionStorage.removeItem(LINK_KEY);
    } catch { /* optional */ }
    // Scrub OAuth parameters immediately. Successful sign-in starts at Home.
    restoreCallbackLocation(linking || failed || !code ? returnHash : "");
  }
  update({ status: "loading", account: null, message: "Checking account session." });
  try {
    const sdk = await client();
    listenForAccount(sdk);
    if (callback) {
      if (failed || !code) {
        if (linking) { await reportLinkFailure(); return; }
        update({ status: "error", account: null, message: "Sign-in was cancelled or could not be completed. You can try again." });
        return;
      }
      if (signedOut) return;
      const exchange = sdk.auth.exchangeCodeForSession(code);
      pendingExchange = exchange;
      const result = await exchange.finally(() => { if (pendingExchange === exchange) pendingExchange = undefined; });
      if (signedOut) return;
      if (result.error) {
        restoreCallbackLocation(returnHash);
        if (linking) { await reportLinkFailure(); return; }
        update({ status: "error", account: null, message: "Sign-in could not be completed. Start again to request a new code." });
        return;
      }
    }
    await verifySession();
    if (callback && state.status !== "verified" && !signedOut) restoreCallbackLocation(returnHash);
  } catch {
    if (callback && !signedOut) restoreCallbackLocation(returnHash);
    if (linking && !signedOut) { await reportLinkFailure(); return; }
    update({ status: "unverified", account: null, message: "Account service is unavailable. You can continue locally." });
  } finally { processingCallback = false; }
}

export async function signInToRunium(provider: AccountProvider) {
  signedOut = false;
  update({ status: "signing-in", account: null, message: "Opening sign-in." });
  try {
    const sdk = await client();
    listenForAccount(sdk);
    try { sessionStorage.removeItem(LINK_KEY); sessionStorage.setItem(RETURN_KEY, safeAccountReturnHash(location.hash)); } catch { /* optional */ }
    const { error } = await sdk.auth.signInWithOAuth({ provider, options: {
      redirectTo: accountCallbackUrl(location.origin, import.meta.env.BASE_URL),
      ...(provider === "github" ? { scopes: "read:user" } : {}),
    } });
    if (error) throw error;
  } catch {
    update({ status: "error", account: null, message: "Could not start sign-in. Check your connection and try again." });
  }
}

export async function connectRuniumProvider(provider: AccountProvider) {
  if (state.status !== "verified" || !state.account || state.account.providers.includes(provider)) return;
  const account = state.account;
  update({ status: "signing-in", account, message: "Opening provider connection." });
  try {
    const sdk = await client();
    listenForAccount(sdk);
    sessionStorage.setItem(RETURN_KEY, safeAccountReturnHash(location.hash));
    sessionStorage.setItem(LINK_KEY, "true");
    const { error } = await sdk.auth.linkIdentity({ provider, options: {
      redirectTo: accountCallbackUrl(location.origin, import.meta.env.BASE_URL),
      ...(provider === "github" ? { scopes: "read:user" } : {}),
    } });
    if (error) throw error;
  } catch {
    try { sessionStorage.removeItem(LINK_KEY); } catch { /* optional */ }
    update({ status: "verified", account, message: "Could not connect that provider. Please try again." });
  }
}

export async function signOutOfRunium() {
  signedOut = true;
  savedProfiles.clear();
  generation++;
  update({ status: "local", account: null, message: "Signed out on this device." });
  try {
    const sdk = await client();
    // An in-flight PKCE exchange may persist a session. Revoke it after it settles.
    await pendingExchange?.catch(() => undefined);
    const { error } = await sdk.auth.signOut({ scope: "local" });
    if (error) throw error;
  } catch {
    try { localStorage.removeItem(ACCOUNT_SESSION_KEY); localStorage.removeItem(ACCOUNT_SESSION_KEY + "-code-verifier"); } catch { /* unavailable */ }
    update({ status: "local", account: null, message: "Signed out locally. The server session could not be revoked while offline." });
  }
}

export function retryRuniumAccount() { signedOut = false; void verifySession(); }

export function useRuniumAccount() {
  const current = useSyncExternalStore(listener => { listeners.add(listener); return () => listeners.delete(listener); }, () => state);
  useEffect(() => { void initializeRuniumAccount(); }, []);
  return current;
}

/** Obtain a current access token for an authenticated server request. Never persist it separately. */
export async function getRuniumAccessToken(): Promise<string> {
  const sdk = await client();
  const { data, error } = await sdk.auth.getSession();
  if (error || !data.session?.access_token) throw new Error("Sign in to Runium to connect OmniRoute.");
  return data.session.access_token;
}
