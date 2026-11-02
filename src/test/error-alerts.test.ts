import { describe, expect, it } from "vitest";
import {
  agentFamily, alertText, buildReport, cleanMessage, cleanRoute, cleanStack, errorHash, isNoise, parseReport, shouldPush,
  MAX_REPORT_BYTES, PUSHES_PER_DAY,
} from "@/lib/error-alerts";

describe("sanitiser", () => {
  it("removes emails, tokens, amounts, quoted values and query strings", () => {
    const m = cleanMessage(
      'Save failed for jane.doe@example.com: amount £1,250.50 rejected, Bearer abc.def.ghi at https://app.example/api/x?token=s3cret&id=4 value "Tesco Clubcard" eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig',
    );
    expect(m).not.toMatch(/jane|example\.com|1,250|s3cret|Tesco|eyJ|abc\.def/);
    expect(m).toContain("[email]");
    expect(m).toContain("[amount]");
    expect(m).toContain("https://app.example/api/x");
    expect(m).toContain('"[value]"');
  });
  it("keeps the first line and at most 300 characters", () => {
    expect(cleanMessage(`TypeError: x\nsecond line`)).toBe("TypeError: x");
    expect(cleanMessage("a".repeat(20) + " " + "b ".repeat(400)).length).toBe(300);
  });
  it("redacts Postgres key values, ids and long numbers", () => {
    const m = cleanMessage("Key (name)=(Rice 5kg) already exists for 6f1c2a9e-1b2c-4d5e-8f90-123456789abc, ref 98765432, GHS 4500");
    expect(m).not.toMatch(/Rice|6f1c2a9e|98765432|4500/);
  });
  it("keeps five frames, drops origins and query strings, keeps line numbers", () => {
    const stack = [
      "TypeError: Cannot read properties of undefined (reading 'map')",
      "    at Budget (https://app.lovable.app/assets/index-AbC123.js?v=2:1:45210)",
      "    at renderWithHooks (https://app.lovable.app/assets/index-AbC123.js:1:12345)",
      "    at a (https://app.lovable.app/assets/a.js#frag:2:3)",
      "    at b (https://app.lovable.app/assets/b.js:4:5)",
      "    at c (https://app.lovable.app/assets/c.js:6:7)",
      "    at d (https://app.lovable.app/assets/d.js:8:9)",
    ].join("\n");
    const out = cleanStack(stack).split("\n");
    expect(out).toHaveLength(5);
    expect(out[0]).toBe("at Budget (/assets/index-AbC123.js:1:45210)");
    expect(out.join("\n")).not.toMatch(/lovable\.app|\?v=|#frag|TypeError/);
  });
  it("reads Safari frames", () => {
    expect(cleanStack("render@https://x.app/assets/index-Q.js:2:300\n@https://x.app/assets/index-Q.js:3:1")).toBe("render@/assets/index-Q.js:2:300\n@/assets/index-Q.js:3:1");
  });
  it("route has no query and no ids", () => {
    expect(cleanRoute("/applications/6f1c2a9e-1b2c-4d5e-8f90-123456789abc?tab=notes#x")).toBe("/applications/:id");
    expect(cleanRoute("/exam/12345")).toBe("/exam/:id");
    expect(cleanRoute("https://x.app/settings?email=a@b.com")).toBe("/settings");
    expect(cleanRoute("")).toBe("/");
  });
  it("names the browser family only", () => {
    expect(agentFamily("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1")).toBe("Safari iOS");
    expect(agentFamily("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36")).toBe("Chrome Android");
    expect(agentFamily("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 Edg/130.0")).toBe("Edge Windows");
    expect(agentFamily("Mozilla/5.0 (Macintosh; Intel Mac OS X 14.0; rv:131.0) Gecko/20100101 Firefox/131.0")).toBe("Firefox macOS");
  });
  it("server re-cleans whatever the browser sent and ignores unknown fields", () => {
    const r = parseReport({ message: "Failed for a@b.co with £12.00", stack: "", route: "/x?y=1", version: "index-Ab<script>", agent: "<b>evil</b>", user_id: "6f1c2a9e-1b2c-4d5e-8f90-123456789abc", test: true });
    expect(r).toEqual({ message: "Failed for [email] with [amount]", stack: "", route: "/x", version: "index-Abscript", agent: "Other", test: true });
    expect(parseReport({ message: "" })).toBeNull();
    expect(parseReport(["x"])).toBeNull();
    expect(parseReport(null)).toBeNull();
    expect(MAX_REPORT_BYTES).toBe(4096);
  });
});

describe("noise filter", () => {
  it.each([
    "ResizeObserver loop completed with undelivered notifications.",
    "ResizeObserver loop limit exceeded",
    "AbortError: The user aborted a request.",
    "signal is aborted without reason",
    "TypeError: Failed to fetch",
    "TypeError: Load failed",
    "NetworkError when attempting to fetch resource.",
    "Offline: try again when connected",
    "Failed to fetch dynamically imported module: /assets/x.js",
    "Script error.",
  ])("ignores %s", (m) => expect(isNoise(m)).toBe(true));
  it("ignores browser extension frames", () => {
    expect(isNoise("TypeError: x is null", "at y (chrome-extension://abc/content.js:1:2)")).toBe(true);
    expect(isNoise("TypeError: x is null", "at y (moz-extension://abc/content.js:1:2)")).toBe(true);
  });
  it("keeps real faults", () => {
    expect(isNoise("TypeError: Cannot read properties of undefined (reading 'map')", "at Budget (/assets/index.js:1:2)")).toBe(false);
  });
  it("buildReport returns null for noise and a clean report otherwise", () => {
    const ctx = { path: "/budget?month=2026-10", ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1", version: "index-AbC123" };
    expect(buildReport(new DOMException("The operation was aborted.", "AbortError"), ctx)).toBeNull();
    const r = buildReport(new TypeError("x.map is not a function"), ctx);
    expect(r).toMatchObject({ message: "TypeError: x.map is not a function", route: "/budget", version: "index-AbC123", agent: "Safari iOS" });
    expect(buildReport({ message: "duplicate key", code: "23505" }, ctx)?.message).toBe("duplicate key");
  });
});

describe("rate limiter", () => {
  const now = new Date("2026-11-02T12:00:00Z");
  it("pushes the first time a message is seen", () => {
    expect(shouldPush({ lastPushedAt: null, pushesToday: 0 }, now)).toBe(true);
  });
  it("waits 6 hours before pushing the same message again", () => {
    expect(shouldPush({ lastPushedAt: "2026-11-02T06:00:01Z", pushesToday: 1 }, now)).toBe(false);
    expect(shouldPush({ lastPushedAt: "2026-11-02T06:00:00Z", pushesToday: 1 }, now)).toBe(true);
  });
  it("stops at 10 pushes a day", () => {
    expect(shouldPush({ lastPushedAt: null, pushesToday: PUSHES_PER_DAY - 1 }, now)).toBe(true);
    expect(shouldPush({ lastPushedAt: null, pushesToday: PUSHES_PER_DAY }, now)).toBe(false);
  });
  it("hashes by source and cleaned message; test reports never share a row with real ones", async () => {
    const a = await errorHash("client", "TypeError: x");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await errorHash("client", "TypeError: x")).toBe(a);
    expect(await errorHash("server", "TypeError: x")).not.toBe(a);
    expect(await errorHash("client", "TypeError: x", true)).not.toBe(a);
  });
  it("alert reads '<App> error' and '<message> on <route>'", () => {
    expect(alertText("Job Tracker", { message: "TypeError: x", route: "/board" })).toEqual({ title: "Job Tracker error", body: "TypeError: x on /board" });
    expect(alertText("A", { message: "m".repeat(200), route: "/" }).body.length).toBeLessThan(100);
  });
});
