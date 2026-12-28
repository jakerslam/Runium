import { useEffect, useReducer, useRef } from "react";
import { X } from "lucide-react";
import type { LocalProfile } from "../runtime/localProfile";
import {
  associateLocalProfile, readAccountAssociation, retryRuniumAccount, runiumAccountConfigured,
  signInToRunium, signOutOfRunium, useRuniumAccount,
} from "../runtime/runiumAccount";
import "./accountIdentity.css";

export function AccountSignInDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const account = useRuniumAccount();
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    return () => { dialog?.close(); previous?.focus(); };
  }, []);
  return <dialog ref={ref} className="account-dialog" aria-labelledby="account-dialog-title" onCancel={onClose}>
    <div className="account-dialog-header">
      <h2 id="account-dialog-title">Welcome to Runium</h2>
      <button type="button" className="account-close" aria-label="Close sign-in" onClick={onClose}><X size={18} /></button>
    </div>
    <p className="account-attribution">By Protheus Labs</p>
    <p>Sign in optionally to establish your Runium account. Your projects stay on this device.</p>
    <div className="account-provider-buttons">
      <button type="button" disabled={!runiumAccountConfigured || account.status === "signing-in"} onClick={() => void signInToRunium("google")}>Continue with Google</button>
      <button type="button" disabled={!runiumAccountConfigured || account.status === "signing-in"} onClick={() => void signInToRunium("github")}>Continue with GitHub</button>
    </div>
    {!runiumAccountConfigured && <p role="status">Account sign-in is not configured for this deployment. You can continue locally.</p>}
    {account.message && <p role="status">{account.message}</p>}
    <button type="button" className="account-local-button" onClick={onClose}>Continue locally</button>
  </dialog>;
}

export function AccountSettings({ profile, onSignIn }: { profile: LocalProfile; onSignIn: () => void }) {
  const state = useRuniumAccount();
  const associated = state.account && readAccountAssociation(profile.localId, state.account.id);
  const [, refresh] = useAccountRefresh();
  return <section className="home-settings account-settings" aria-label="Runium account">
    <h2>Runium account</h2>
    {state.account ? <>
      <p>Signed in as <strong>{state.account.displayName}</strong>.</p>
      <p>Connected providers: {state.account.providers.join(", ") || "Unavailable"}</p>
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

function useAccountRefresh() { return useReducer((n: number) => n + 1, 0); }
