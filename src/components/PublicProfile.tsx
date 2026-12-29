import { useEffect, useState } from "react";
import { Code2, Link, Pencil, CalendarDays } from "lucide-react";
import { AccountAvatar } from "./AccountIdentity";
import { loadMyRuniumProfile, loadPublicRuniumProfile, normalizeRuniumUsername, publicProfilePath, runiumAccountConfigured, useRuniumAccount, type PublicRuniumProfile } from "../runtime/runiumAccount";
import "./accountIdentity.css";

export function PublicProfile({ username }: { username: string }) {
  const handle = normalizeRuniumUsername(username);
  const account = useRuniumAccount();
  const [ownedHandle, setOwnedHandle] = useState<string | null>(null);
  const [shareStatus, setShareStatus] = useState("");
  const [shareFallback, setShareFallback] = useState(false);
  const [result, setResult] = useState<{ handle: string | null; profile?: PublicRuniumProfile | null; error?: string } | null>(null);
  useEffect(() => {
    let active = true;
    if (!handle || !runiumAccountConfigured) return;
    void loadPublicRuniumProfile(handle).then(profile => { if (active) setResult({ handle, profile }); })
      .catch(() => { if (active) setResult({ handle, error: "Could not load this profile. Please try again later." }); });
    return () => { active = false; };
  }, [handle]);
  useEffect(() => {
    let active = true;
    setOwnedHandle(null);
    if (account.status === "verified" && account.account) {
      void loadMyRuniumProfile().then(profile => { if (active) setOwnedHandle(profile?.username ?? null); }).catch(() => undefined);
    }
    return () => { active = false; };
  }, [account.status, account.account?.id]);
  const current = result?.handle === handle ? result : null;
  const shareUrl = handle ? new URL(publicProfilePath(handle, import.meta.env.BASE_URL), location.origin).href : "";
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareStatus("Profile link copied."); setShareFallback(false);
    } catch { setShareFallback(true); setShareStatus("Select and copy the profile link."); }
  }
  return <section className="public-profile-page" aria-label="Runium public profile">
    <header className="public-profile-header"><a className="public-profile-home" href={import.meta.env.BASE_URL}><Code2 size={19} /> Runium</a></header>
    <div className="public-profile-card">
      {!handle ? <h1>Profile not found</h1> : !runiumAccountConfigured ? <p>Public profiles are unavailable in this deployment.</p>
        : !current ? <p role="status">Loading profile…</p> : current.error ? <p role="alert">{current.error}</p>
        : !current.profile ? <h1>Profile not found</h1> : <>
          <span className="account-profile-avatar public-profile-avatar" aria-hidden="true">
            <AccountAvatar account={{ id: current.profile.username, displayName: current.profile.displayName, avatarUrl: current.profile.avatarUrl, providers: [], createdAt: current.profile.createdAt }} />
          </span>
          <h1>{current.profile.displayName}</h1><p className="public-profile-handle">@{current.profile.username}</p>
          {!Number.isNaN(Date.parse(current.profile.createdAt)) && <small className="public-profile-joined"><CalendarDays size={15} aria-hidden="true" /> Joined {new Date(current.profile.createdAt).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</small>}
          <div className="public-profile-actions">
            <button type="button" onClick={() => void copyLink()}><Link size={16} aria-hidden="true" /> Copy profile link</button>
            {ownedHandle === current.profile.username && <a href={import.meta.env.BASE_URL + "#/home/settings/profile"}><Pencil size={16} aria-hidden="true" /> Edit profile</a>}
          </div>
          {shareStatus && <p role="status">{shareStatus}</p>}
          {shareFallback && <input aria-label="Profile link" value={shareUrl} readOnly onFocus={e => e.currentTarget.select()} />}
        </>}
    </div>
  </section>;
}
