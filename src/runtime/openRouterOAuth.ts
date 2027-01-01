// The verifier and resulting key stay in memory for this connection session.
function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function connectOpenRouter(): Promise<string> {
  const popup = window.open("about:blank", "runium-openrouter", "popup,width=520,height=720");
  if (!popup) throw new Error("Allow popups to connect OpenRouter, or paste an API key instead.");
  try {
    const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
    const state = base64url(crypto.getRandomValues(new Uint8Array(24)));
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    const callback = new URL("/openrouter-callback.html", window.location.origin);
    callback.searchParams.set("state", state);
    const url = new URL("https://openrouter.ai/auth");
    url.searchParams.set("callback_url", callback.href);
    url.searchParams.set("code_challenge", base64url(new Uint8Array(digest)));
    url.searchParams.set("code_challenge_method", "S256");
    const code = await new Promise<string>((resolve, reject) => {
      const cleanup = () => { window.removeEventListener("message", receive); clearInterval(poll); clearTimeout(timer); };
      const receive = (event: MessageEvent) => {
        if (event.origin !== window.location.origin || event.source !== popup || event.data?.type !== "runium-openrouter-callback" || event.data?.state !== state) return;
        cleanup();
        if (typeof event.data.code === "string" && event.data.code.length > 0 && event.data.code.length < 2048) resolve(event.data.code);
        else reject(new Error("OpenRouter authorization was cancelled."));
      };
      const poll = window.setInterval(() => { if (popup.closed) { cleanup(); reject(new Error("OpenRouter connection was cancelled.")); } }, 500);
      const timer = window.setTimeout(() => { cleanup(); reject(new Error("OpenRouter authorization timed out.")); }, 600000);
      window.addEventListener("message", receive);
      popup.location.href = url.href;
    });
    const response = await fetch("https://openrouter.ai/api/v1/auth/keys", {
      method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
      body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: "S256" }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error("OpenRouter could not exchange the authorization. Try again.");
    const result = await response.json() as { key?: unknown };
    if (typeof result.key !== "string" || result.key.length < 8) throw new Error("OpenRouter returned no API key.");
    return result.key;
  } finally { popup.close(); }
}
