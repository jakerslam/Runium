(() => {
  const params = new URLSearchParams(window.location.search);
  const message = { type: "runium-openrouter-callback", state: params.get("state"), code: params.get("code") };
  window.history.replaceState(null, "", window.location.pathname);
  if (window.opener) window.opener.postMessage(message, window.location.origin);
  window.close();
})();
