import { useEffect, useState } from "react";
import { Book, Search } from "lucide-react";
import { GithubMark } from "./Utilities/GithubMark";
import { githubClient, type GitHubRepositoryRow } from "../runtime/codeStudioGitHub";
import { getGitHubConnection, setGitHubConnection, useGitHubConnection } from "../runtime/githubConnection";

export function GitHubAccountPanel() {
  const account = useGitHubConnection();
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <section className="rn-github-account" aria-label="GitHub account">
    <div className="rn-github-heading"><GithubMark size={22}/><div><strong>GitHub</strong><small>{account ? "Connected as " + account.login : "Browse repositories with your account"}</small></div>
      {account && <button type="button" onClick={() => { setGitHubConnection(null); setError(""); }}>Disconnect</button>}</div>
    {!account && <details><summary>Connect GitHub</summary>
      <form onSubmit={async event => {
        event.preventDefault(); if (!token.trim() || busy) return;
        setBusy(true); setError("");
        try { const login = await githubClient(token.trim()).account(); setGitHubConnection({ login, token: token.trim() }); setToken(""); }
        catch (reason) { setError(reason instanceof Error ? reason.message : "Could not connect GitHub."); }
        finally { setBusy(false); }
      }}>
        <label>GitHub token<input type="password" autoComplete="off" value={token} onChange={event => setToken(event.target.value)} required/></label>
        <small>Use a fine-grained token with repository metadata and contents read access. It stays in this tab’s memory and must be entered again after reload. Git operations may forward it through Runium’s Git gateway.</small>
        <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">Create a fine-grained token ↗</a>
        <button disabled={busy || !token.trim()}>{busy ? "Verifying…" : "Verify and connect"}</button>
      </form>
    </details>}
    {error && <p role="alert">{error}</p>}
  </section>;
}

export function GitHubRepositoryBrowser({ onImport, busy }: { onImport(repository: string): void; busy: boolean }) {
  const account = useGitHubConnection();
  const [rows, setRows] = useState<GitHubRepositoryRow[]>([]);
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setRows([]); setPage(0); setMore(false); setError(""); setLoading(false);
    if (!account) return;
    setLoading(true);
    void githubClient(account.token).repositories(1).then(result => {
      if (live) { setRows(result); setPage(1); setMore(result.length === 50); }
    }).catch(reason => { if (live) setError(reason instanceof Error ? reason.message : "Could not load repositories."); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [account, attempt]);
  const loadMore = async () => {
    if (!account || loading) return;
    setLoading(true); setError("");
    try {
      const next = await githubClient(account.token).repositories(page + 1);
      if (getAccountStillCurrent(account)) {
        setRows(old => [...old, ...next.filter(row => !old.some(item => item.fullName === row.fullName))]);
        setPage(page + 1); setMore(next.length === 50);
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load repositories."); }
    finally { setLoading(false); }
  };
  if (!account) return null;
  const filtered = rows.filter(row => row.fullName.toLowerCase().includes(query.toLowerCase().trim()));
  return <section className="rn-repo-browser" aria-label="GitHub repositories">
    <label className="rn-repo-search"><Search size={17}/><input aria-label="Search repositories" placeholder="Search repositories" value={query} onChange={event => setQuery(event.target.value)}/></label>
    {loading && <p role="status">Loading repositories…</p>}
    {error && <p role="alert">{error} <button type="button" onClick={() => { if (!page) setAttempt(value => value + 1); else void loadMore(); }}>Retry</button></p>}
    {!loading && !error && !filtered.length && <p>No matching repositories in the loaded results.</p>}
    {filtered.map(row => <div className="rn-repo-row" key={row.fullName}><Book size={18} aria-hidden="true"/>
      <div><strong>{row.fullName}</strong><small>{row.language ?? "Repository"} · {row.private ? "Private" : "Public"}</small></div>
      <button type="button" disabled={busy} onClick={() => onImport(row.fullName)}>Import</button>
    </div>)}
    {more && <button type="button" disabled={loading} onClick={() => void loadMore()}>Load more repositories</button>}
  </section>;
}

function getAccountStillCurrent(account: NonNullable<ReturnType<typeof getGitHubConnection>>) { return getGitHubConnection() === account; }
