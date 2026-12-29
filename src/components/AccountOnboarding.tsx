import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { applyRuniumProfile, loadMyRuniumProfile, normalizeRuniumUsername, saveRuniumProfile, useRuniumAccount, type RuniumAccount } from "../runtime/runiumAccount";
import "./accountIdentity.css";

export function AccountOnboarding() {
  const { status, account } = useRuniumAccount();
  const [setupId, setSetupId] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setSetupId(null);
    if (status !== "verified" || !account) return;
    const id = account.id;
    void loadMyRuniumProfile().then(profile => {
      if (!active) return;
      if (profile) { applyRuniumProfile(id, profile); return; }
      try { if (sessionStorage.getItem("runium:profile:setup-skipped:" + id)) return; } catch { /* optional */ }
      setSetupId(id);
    }).catch(() => { /* Settings offers a retry if the profile service is unavailable. */ });
    return () => { active = false; };
  }, [status, account?.id]);
  if (!account || setupId !== account.id) return null;
  return <ProfileSetupDialog key={account.id} account={account} onClose={skip => {
    if (skip) { try { sessionStorage.setItem("runium:profile:setup-skipped:" + account.id, "true"); } catch { /* optional */ } }
    setSetupId(null);
  }} />;
}

function ProfileSetupDialog({ account, onClose }: { account: RuniumAccount; onClose: (skip: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(account.displayName);
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement as HTMLElement | null;
    element?.showModal();
    return () => { element?.close(); previous?.focus(); };
  }, []);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!normalizeRuniumUsername(username)) { setError("Use 3–30 letters, numbers, hyphens or underscores, starting and ending with a letter or number."); return; }
    setSaving(true); setError("");
    try { await saveRuniumProfile(username, account, name); onClose(false); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save your profile."); }
    finally { setSaving(false); }
  }
  return <dialog ref={dialog} className="account-dialog account-setup-dialog" aria-labelledby="account-setup-title" onCancel={event => { event.preventDefault(); if (!saving) onClose(true); }}>
    <div className="account-dialog-header"><h2 id="account-setup-title">Set up your profile</h2>
      <button type="button" className="account-close" aria-label="Close profile setup" disabled={saving} onClick={() => onClose(true)}><X size={18} /></button></div>
    <p className="account-dialog-description">Your sign-in details are a starting point. Choose how you appear on Runium.</p>
    <form onSubmit={event => void submit(event)}>
      <label>Display name<input value={name} onChange={e => setName(e.target.value)} maxLength={80} required /></label>
      <label>Runium username<input value={username} onChange={e => setUsername(e.target.value)} placeholder="your-username" maxLength={31} autoCapitalize="none" spellCheck={false} required /></label>
      <p>Publishing makes your display name and profile photo public. Your email stays private.</p>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={saving}>{saving ? "Saving…" : "Finish profile"}</button>
      <button type="button" className="account-local-button" disabled={saving} onClick={() => onClose(true)}>Set up later</button>
    </form>
  </dialog>;
}
