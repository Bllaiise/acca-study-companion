import { describe, expect, it, beforeEach } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { clearPersistedQueries, isOfflineError, lastUser, packQueries, rememberUser, restoreQueries, unpackQueries, PERSIST_MAX_AGE } from "@/lib/query-persist";

const now = Date.parse("2026-11-02T08:00:00Z");

describe("saved query data", () => {
  beforeEach(() => localStorage.clear());
  it("round-trips fresh entries", () => {
    const raw = packQueries([{ key: ["a"], data: { x: 1 }, updatedAt: now - 1000 }], now);
    expect(unpackQueries(raw, now)).toEqual([{ key: ["a"], data: { x: 1 }, updatedAt: now - 1000 }]);
  });
  it("drops data older than 7 days and malformed input", () => {
    const old = packQueries([{ key: ["a"], data: 1, updatedAt: now - PERSIST_MAX_AGE - 1 }], now);
    expect(unpackQueries(old, now)).toEqual([]);
    expect(unpackQueries(packQueries([{ key: ["a"], data: 1, updatedAt: now }], now - PERSIST_MAX_AGE - 1), now)).toEqual([]);
    expect(unpackQueries("{not json", now)).toEqual([]);
    expect(unpackQueries(null, now)).toEqual([]);
  });
  it("restores only for the same user and never over newer data", () => {
    localStorage.setItem("rq-cache:u1", packQueries([{ key: ["a"], data: "saved", updatedAt: now - 5000 }], now));
    const qc = new QueryClient();
    expect(restoreQueries(qc, "u2", now)).toBe(0);
    qc.setQueryData(["a"], "newer", { updatedAt: now });
    expect(restoreQueries(qc, "u1", now)).toBe(0);
    expect(qc.getQueryData(["a"])).toBe("newer");
    const fresh = new QueryClient();
    expect(restoreQueries(fresh, "u1", now)).toBe(1);
    expect(fresh.getQueryData(["a"])).toBe("saved");
  });
  it("sign-out clears saved data and the last user", () => {
    rememberUser({ id: "u1", email: "a@b.c" });
    localStorage.setItem("rq-cache:u1", "x");
    localStorage.setItem("theme", "dark");
    expect(lastUser()).toEqual({ id: "u1", email: "a@b.c" });
    clearPersistedQueries();
    expect(lastUser()).toBeNull();
    expect(localStorage.getItem("rq-cache:u1")).toBeNull();
    expect(localStorage.getItem("theme")).toBe("dark");
  });
  it("treats network failures as offline", () => {
    expect(isOfflineError("TypeError: Failed to fetch", true)).toBe(true);
    expect(isOfflineError("Load failed", true)).toBe(true);
    expect(isOfflineError("duplicate key", true)).toBe(false);
    expect(isOfflineError("duplicate key", false)).toBe(true);
  });
});
