import { describe, expect, it } from "vitest";
import { base64url, generateHubKey, hubBody, publicJwk, signHubBody } from "@/lib/hub";

const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));

describe("hub summary", () => {
  it("builds the body the receiver expects", () => {
    const body = JSON.parse(hubBody("club", [{ key: "nav", label: "NAV", value: "GH₵1.00", tone: "neutral" }], new Date("2026-11-02T08:00:00Z")));
    expect(body).toEqual({ app: "club", owner: "seyramblaise@gmail.com", sent_at: "2026-11-02T08:00:00.000Z", items: [{ key: "nav", label: "NAV", value: "GH₵1.00", tone: "neutral" }] });
  });
  it("rejects no items and more than six", () => {
    expect(() => hubBody("club", [])).toThrow();
    const seven = Array.from({ length: 7 }, (_, i) => ({ key: `k${i}`, label: "L", value: "1", tone: "neutral" as const }));
    expect(() => hubBody("club", seven)).toThrow();
  });
  it("signs so the public key verifies the exact bytes, and only those", async () => {
    const priv = await generateHubKey();
    const pub = publicJwk(priv);
    expect(pub).not.toHaveProperty("d");
    const body = hubBody("acca", [{ key: "x", label: "Hours this week", value: "3.5", tone: "good" }]);
    const sig = await signHubBody(priv, body);
    expect(fromB64url(sig).length).toBe(64);
    const key = await crypto.subtle.importKey("jwk", pub, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, fromB64url(sig), new TextEncoder().encode(body));
    expect(ok).toBe(true);
    const bad = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, fromB64url(sig), new TextEncoder().encode(body + " "));
    expect(bad).toBe(false);
  });
  it("base64url has no padding or unsafe characters", () => {
    expect(base64url(new Uint8Array([251, 255, 254]))).toBe("-__-");
  });
});
