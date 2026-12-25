import { describe, expect, it } from "vitest";
import {
  supabaseDashboardUrl,
  validateSupabasePublishableKey,
  validateSupabaseUrl,
} from "./supabaseConnections";

function fakeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}.sig`;
}

describe("supabaseConnections validation", () => {
  it("accepts https supabase.co URLs and extracts project ref", () => {
    const result = validateSupabaseUrl("https://abcdefg.supabase.co/");
    expect(result).toEqual({ ok: true, url: "https://abcdefg.supabase.co", projectRef: "abcdefg" });
    expect(supabaseDashboardUrl("https://abcdefg.supabase.co")).toBe("https://supabase.com/dashboard/project/abcdefg");
  });

  it("allows http only for localhost/127.0.0.1", () => {
    expect(validateSupabaseUrl("http://127.0.0.1:54321").ok).toBe(true);
    expect(validateSupabaseUrl("http://example.com").ok).toBe(false);
  });

  it("accepts publishable and legacy anon keys", () => {
    expect(validateSupabasePublishableKey("sb_publishable_demo_123")).toEqual({
      ok: true,
      key: "sb_publishable_demo_123",
      kind: "publishable",
    });
    const anon = fakeJwt({ role: "anon" });
    expect(validateSupabasePublishableKey(anon)).toEqual({ ok: true, key: anon, kind: "legacy-anon" });
  });

  it("rejects secret keys, service_role JWTs, and postgres URLs", () => {
    expect(validateSupabasePublishableKey("sb_secret_nope").ok).toBe(false);
    expect(validateSupabasePublishableKey(fakeJwt({ role: "service_role" })).ok).toBe(false);
    expect(validateSupabasePublishableKey("postgresql://user:pass@host/db").ok).toBe(false);
  });
});
