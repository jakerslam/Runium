import { useSyncExternalStore, useEffect } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";

export type AccountProvider = "google" | "github";
export interface RuniumAccount {
  id: string;
  displayName: string;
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
  const name = user.user_metadata?.full_name ?? user.user_metadata?.name;
  return { id: user.id, displayName: typeof name === "string" && name.trim() ? name.trim().slice(0, 80) : "Runium account",
    providers, createdAt: user.created_at };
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

let state: AccountState = { status: "local", account: null, message: "" };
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
    update({ status: "verified", account: accountFromUser(data.user), message: "Signed in to Runium." });
  } catch {
    if (current === generation && !signedOut) update({ status: "unverified", account: null, message: "Account verification is unavailable. You can continue locally." });
  }
}

function listenForAccount(sdk: SupabaseClient) {
  if (started) return;
  started = true;
  sdk.auth.onAuthStateChange(event => {
    // SDK callbacks hold an auth lock. Verify outside that callback.
    if (event === "SIGNED_OUT") {
      generation++;
      update({ status: "local", account: null, message: "Signed out on this device." });
    } else if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") {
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
export async function initializeRuniumAccount() {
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
  if (!hasSession && !callback) return;
  let code: string | null = null;
  let failed = false;
  if (callback) {
    processingCallback = true;
    code = url.searchParams.get("code");
    failed = url.searchParams.has("error") || url.searchParams.has("error_code");
    let hash = "";
    try { hash = safeAccountReturnHash(sessionStorage.getItem(RETURN_KEY)); sessionStorage.removeItem(RETURN_KEY); } catch { /* optional */ }
    history.replaceState(null, "", new URL(import.meta.env.BASE_URL, location.origin).pathname + hash);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }
  update({ status: "loading", account: null, message: "Checking account session." });
  try {
    const sdk = await client();
    listenForAccount(sdk);
    if (callback) {
      if (failed || !code) {
        update({ status: "error", account: null, message: "Sign-in was cancelled or could not be completed. You can try again." });
        return;
      }
      if (signedOut) return;
      const exchange = sdk.auth.exchangeCodeForSession(code);
      pendingExchange = exchange;
      const result = await exchange.finally(() => { if (pendingExchange === exchange) pendingExchange = undefined; });
      if (signedOut) return;
      if (result.error) {
        update({ status: "error", account: null, message: "Sign-in could not be completed. Start again to request a new code." });
        return;
      }
    }
    await verifySession();
  } catch {
    update({ status: "unverified", account: null, message: "Account service is unavailable. You can continue locally." });
  } finally { processingCallback = false; }
}

export async function signInToRunium(provider: AccountProvider) {
  signedOut = false;
  update({ status: "signing-in", account: null, message: "Opening sign-in." });
  try {
    const sdk = await client();
    listenForAccount(sdk);
    try { sessionStorage.setItem(RETURN_KEY, safeAccountReturnHash(location.hash)); } catch { /* optional */ }
    const { error } = await sdk.auth.signInWithOAuth({ provider, options: {
      redirectTo: accountCallbackUrl(location.origin, import.meta.env.BASE_URL),
      ...(provider === "github" ? { scopes: "read:user" } : {}),
    } });
    if (error) throw error;
  } catch {
    update({ status: "error", account: null, message: "Could not start sign-in. Check your connection and try again." });
  }
}

export async function signOutOfRunium() {
  signedOut = true;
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
