// Apply OpenRouter's documented price ceiling to every free request.
export function freeRouterRequest(bodyText: string): string {
  const body = JSON.parse(bodyText) as { model?: unknown; [key: string]: unknown };
  if (typeof body.model !== "string" || !(body.model === "openrouter/free" || body.model.endsWith(":free")))
    throw new Error("A free OpenRouter model is required.");
  body.provider = { max_price: { prompt: 0, completion: 0, request: 0, image: 0 } };
  delete body.plugins;
  delete body.models;
  return JSON.stringify(body);
}

export const freeRouterFetch: typeof fetch = async (input, init) => {
  if (typeof init?.body !== "string") throw new Error("Invalid free routing request.");
  return fetch(input, { ...init, body: freeRouterRequest(init.body), redirect: "error" });
};
