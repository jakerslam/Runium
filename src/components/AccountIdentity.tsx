import { useEffect, useReducer, useRef, useState } from "react";
import { HardDrive, X } from "lucide-react";
import { GoogleMark } from "./Utilities/GoogleMark";
import { GithubMark } from "./Utilities/GithubMark";
import { profileInitials, type LocalProfile } from "../runtime/localProfile";
import {
  associateLocalProfile, readAccountAssociation, retryRuniumAccount, runiumAccountConfigured,
  signInToRunium, signOutOfRunium, useRuniumAccount, type RuniumAccount,
  loadMyRuniumProfile, normalizeRuniumUsername, publicProfilePath, saveRuniumProfile, type PublicRuniumProfile,
  connectRuniumProvider,
} from "../runtime/runiumAccount";
import "./accountIdentity.css";

export function AccountAvatar({ account }: { account: RuniumAccount }) {
  return <AccountAvatarImage key={(account.avatarUrls ?? [account.avatarUrl]).join("|") || account.id} account={account} />;
}

function AccountAvatarImage({ account }: { account: RuniumAccount }) {
  const [index, setIndex] = useState(0);
  const urls = account.avatarUrls?.length ? account.avatarUrls : account.avatarUrl ? [account.avatarUrl] : [];
  return urls[index]
    ? <img key={urls[index]} src={urls[index]} alt="" referrerPolicy="no-referrer" onError={() => setIndex(current => current + 1)} />
    : <>{profileInitials(account.displayName)}</>;
}

export function HomeAccountInvitation({ onDismiss }: { onDismiss: () => void }) {
  const account = useRuniumAccount();
  useEffect(() => { if (account.status === "verified") onDismiss(); }, [account.status, onDismiss]);
  if (account.status === "loading" || account.status === "verified") return null;
  return <AccountSignInDialog welcome onClose={onDismiss} />;
}

export function AccountSignInDialog({ onClose, welcome = false }: { onClose: () => void; welcome?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const account = useRuniumAccount();
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    dialog?.querySelector<HTMLButtonElement>("[data-initial-focus]")?.focus();
    return () => { dialog?.close(); previous?.focus(); };
  }, []);
  return <dialog ref={ref} className="account-dialog" aria-labelledby="account-dialog-title" onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="account-dialog-header">
      <div className="account-dialog-brand"><strong>Runium</strong><span>By Protheus Labs</span></div>
      <button type="button" className="account-close" aria-label="Close sign-in" onClick={onClose}><X size={18} /></button>
    </div>
    <h2 id="account-dialog-title">{welcome ? "Welcome to Runium" : "Sign in to Runium"}</h2>
    <p className="account-dialog-description">Sign in or create an account to get started.</p>
    {runiumAccountConfigured ? <div className="account-provider-buttons">
      <button type="button" data-initial-focus disabled={account.status === "signing-in"} onClick={() => void signInToRunium("google")}><GoogleMark /><span>Continue with Google</span></button>
      <button type="button" disabled={account.status === "signing-in"} onClick={() => void signInToRunium("github")}><GithubMark size={20} /><span>Continue with GitHub</span></button>
    </div> : <p role="status" className="account-dialog-notice">Sign-in is unavailable on this deployment. You can still use Runium locally.</p>}
    {(account.status === "error" || account.status === "signing-in") && <p role="status">{account.message}</p>}
    <div className="account-dialog-local"><button type="button" data-initial-focus={!runiumAccountConfigured || undefined} className="account-local-button" onClick={onClose}>Continue locally</button>
      <p className="account-storage-disclosure"><HardDrive size={16} aria-hidden="true" /><span>For now, your projects are stored locally in this browser on your device. Clearing browser data may delete your projects. We recommend exporting important projects to keep a backup.</span></p>
    </div>
  </dialog>;
}

export function AccountSettings({ profile, onSignIn }: { profile: LocalProfile; onSignIn: () => void }) {
  const state = useRuniumAccount();
  const associated = state.account && readAccountAssociation(profile.localId, state.account.id);
  const [, refresh] = useAccountRefresh();
  return <section className="home-settings account-settings" aria-label="Runium account">
    <h2>Runium account</h2>
    {state.account ? <>
      <div className="account-profile-summary">
        <span className="account-profile-avatar" aria-hidden="true"><AccountAvatar account={state.account} /></span>
        <div><strong>{state.account.displayName}</strong>{state.account.email && <small>{state.account.email}</small>}</div>
      </div>
      <dl className="account-profile-details">
        {state.account.runiumUsername && <><dt>Runium username</dt><dd>@{state.account.runiumUsername}</dd></>}
        <dt>Connected providers</dt><dd>{state.account.providers.map(p => p === "github" ? "GitHub" : "Google").join(", ") || "Unavailable"}</dd>
        {state.account.createdAt && !Number.isNaN(Date.parse(state.account.createdAt)) && <><dt>Account created</dt><dd>{new Date(state.account.createdAt).toLocaleDateString()}</dd></>}
      </dl>
      <div className="account-connections">
        {(["google", "github"] as const).filter(provider => !state.account!.providers.includes(provider)).map(provider =>
          <button key={provider} type="button" disabled={state.status === "signing-in"} onClick={() => void connectRuniumProvider(provider)}>
            Connect {provider === "google" ? "Google" : "GitHub"}
          </button>)}
        {state.message.startsWith("Could not connect") && <p role="alert">{state.message}</p>}
      </div>
      <PublicProfileSettings key={state.account.id} account={state.account} />
      <p>{associated ? "This local profile is associated with this account on this device." : "Your local profile remains separate from this account."}</p>
      {!associated && <><p>Association stores the account ID on this device only. It does not upload your profile or projects. Associating replaces any previous association on this device.</p>
        <button type="button" onClick={() => { if (associateLocalProfile(profile.localId, state.account!.id)) refresh(); }}>Associate local profile</button></>}
      <button type="button" onClick={() => void signOutOfRunium()}>Sign out</button>
    </> : <>
      <p>{state.message || "You are using Runium locally. An account is optional."}</p>
      {(state.status === "unverified" || state.status === "expired") && <button type="button" onClick={retryRuniumAccount}>Retry verification</button>}
      <button type="button" onClick={onSignIn}>Sign in to Runium</button>
    </>}
    <details className="account-hint">
      <summary>Account deletion</summary>
      <p>To request deletion, contact the deployment owner privately for identity verification and confirmation. Local projects will remain on this device.</p>
    </details>
    <p className="account-hint">Signing in does not enable cloud sync, repository access, or agent permissions.</p>
  </section>;
}

function PublicProfileSettings({ account }: { account: RuniumAccount }) {
  const [profile, setProfile] = useState<PublicRuniumProfile | null>(null);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState(account.displayName);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void loadMyRuniumProfile().then(result => {
      if (!active) return;
      setProfile(result);
      setUsername(result?.username ?? "");
      setDisplayName(result?.displayName ?? account.displayName);
    }).catch(() => { if (active) { setLoadFailed(true); setError("Could not load your public profile."); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    const handle = normalizeRuniumUsername(username);
    if (!handle) { setError("Use 3–30 letters, numbers, hyphens or underscores. Start and end with a letter or number."); return; }
    setSaving(true); setError(""); setMessage("");
    try {
      const saved = await saveRuniumProfile(handle, account, displayName);
      setProfile(saved); setUsername(saved.username); setMessage("Public profile saved.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save your profile."); }
    finally { setSaving(false); }
  }
  return <section className="account-public-settings" aria-label="Public Runium profile">
    <h3>Public profile</h3>
    <p>Choose your Runium @username. Publishing makes your display name and photo public. Your email stays private.</p>
    {loading ? <p role="status">Loading your profile…</p> : loadFailed ?
      <button type="button" onClick={() => { setError(""); setLoadFailed(false); setLoading(true); setAttempt(n => n + 1); }}>Retry</button> : <form onSubmit={event => void save(event)}>
      <label>Display name <input className="home-setting-input" value={displayName} onChange={e => setDisplayName(e.target.value)} maxLength={80} required /></label>
      <label>Runium username <input className="home-setting-input" value={username} onChange={e => { setUsername(e.target.value); setMessage(""); setError(""); }} placeholder="your-username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={31} /></label>
      {profile && <p><a href={publicProfilePath(profile.username, import.meta.env.BASE_URL)}>View @{profile.username}</a></p>}
      {profile && normalizeRuniumUsername(username) !== profile.username && <p>Changing your username will break your previous profile link.</p>}
      <button type="submit" disabled={saving}>{saving ? "Saving…" : profile ? "Save public profile" : "Publish profile"}</button>
    </form>}
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
  </section>;
}

function useAccountRefresh() { return useReducer((n: number) => n + 1, 0); }
