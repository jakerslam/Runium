import { describe, expect, it } from "vitest";
import { freeRouterRequest } from "../../api/freeRouter";

describe("OpenRouter free routing", () => {
  it("rejects paid models and pins the price ceiling", () => {
    expect(() => freeRouterRequest(JSON.stringify({ model: "vendor/model" }))).toThrow();
    const result = JSON.parse(freeRouterRequest(JSON.stringify({
      model: "openrouter/free", provider: { max_price: { prompt: 10 } },
      models: ["paid/model"], plugins: [{ id: "web" }], stream: true,
    })));
    expect(result.provider.max_price).toEqual({ prompt: 0, completion: 0, request: 0, image: 0 });
    expect(result.models).toBeUndefined();
    expect(result.plugins).toBeUndefined();
    expect(result.stream).toBe(true);
  });
  it("accepts named free variants", () => {
    expect(JSON.parse(freeRouterRequest('{"model":"vendor/model:free"}')).model).toBe("vendor/model:free");
  });
});
