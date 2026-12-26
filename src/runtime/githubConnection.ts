import { useSyncExternalStore } from "react";

type GitHubConnection = { login: string; token: string };
let connection: GitHubConnection | null = null;
const listeners = new Set<() => void>();
export function setGitHubConnection(next: GitHubConnection | null) {
  connection = next;
  listeners.forEach(listener => listener());
}
export function getGitHubConnection() { return connection; }
export function useGitHubConnection() {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, getGitHubConnection, () => null);
}
