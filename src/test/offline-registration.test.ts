import { describe, expect, it } from "vitest";
import { loadedAssets, offlineRegistrationAllowed } from "@/lib/offline-registration";

describe("service worker registration", () => {
  it("only in the published production app, never in previews, frames or dev", () => {
    expect(offlineRegistrationAllowed("acca-study-compass.lovable.app", false, false, false)).toBe(false);
    expect(offlineRegistrationAllowed("acca-study-compass.lovable.app", true, true, false)).toBe(false);
    expect(offlineRegistrationAllowed("acca-study-compass.lovable.app", true, false, true)).toBe(false);
    for (const host of ["id-preview--abc.lovable.app", "preview-v2--abc.gpt-eng.com", "project--abc-dev.lovable.app", "x.lovableproject.com", "beta.lovable.dev"]) expect(offlineRegistrationAllowed(host, true, false, false)).toBe(false);
    expect(offlineRegistrationAllowed("acca-study-compass.lovable.app", true, false, false)).toBe(true);
    expect(offlineRegistrationAllowed("localhost", true, false, false)).toBe(true);
  });
  it("keeps only this site's hashed built files", () => {
    expect(loadedAssets([
      "https://app.test/assets/index-AbCdEf12.js", "https://app.test/assets/index-AbCdEf12.js", "https://app.test/assets/styles-Zx9_8yWq.css",
      "https://app.test/api/mcp", "https://other.test/assets/x-AbCdEf12.js", "https://app.test/icon-192.png", "not a url",
    ], "https://app.test")).toEqual(["https://app.test/assets/index-AbCdEf12.js", "https://app.test/assets/styles-Zx9_8yWq.css"]);
  });
});
