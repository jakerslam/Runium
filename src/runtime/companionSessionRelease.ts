// Best effort on page exit. The companion's heartbeat expiry remains the fallback.
export function releaseCompanionSession(base: string, token: string): void {
  void fetch(base + "/disconnect", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: "{}",
    credentials: "omit",
    redirect: "error",
    keepalive: true,
  }).catch(() => {});
}
