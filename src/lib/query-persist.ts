// Saved query data on this device, so the app opens with the last data at once and can be read offline.
// Keyed by user id, kept 7 days, cleared on sign-out. Pure pack/unpack tested in src/test/query-persist.test.ts.
import type { QueryClient, QueryKey } from "@tanstack/react-query";

export const PERSIST_MAX_AGE = 7 * 86_400_000;
const PREFIX = "rq-cache:";
const LAST_USER = "rq-last-user";

export interface SavedQuery { key: QueryKey; data: unknown; updatedAt: number }

export function packQueries(entries: SavedQuery[], now: number): string {
  return JSON.stringify({ v: 1, savedAt: now, entries });
}

/** Entries still fresh enough to show; anything malformed or older than maxAge is dropped. */
export function unpackQueries(raw: string | null, now: number, maxAge = PERSIST_MAX_AGE): SavedQuery[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as { v?: number; savedAt?: number; entries?: SavedQuery[] };
    if (parsed.v !== 1 || !Array.isArray(parsed.entries) || typeof parsed.savedAt !== "number" || now - parsed.savedAt > maxAge) return [];
    return parsed.entries.filter((e) => Array.isArray(e.key) && typeof e.updatedAt === "number" && now - e.updatedAt <= maxAge && e.data !== undefined);
  } catch {
    return [];
  }
}

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage full or blocked: the app still works online */ } };

/** Puts this user's saved data into the query cache (only where the cache has nothing newer). Returns how many. */
export function restoreQueries(qc: QueryClient, userId: string, now = Date.now()): number {
  let n = 0;
  for (const e of unpackQueries(read(PREFIX + userId), now)) {
    const current = qc.getQueryState(e.key);
    if (current?.dataUpdatedAt && current.dataUpdatedAt >= e.updatedAt) continue;
    qc.setQueryData(e.key, e.data, { updatedAt: e.updatedAt });
    n++;
  }
  return n;
}

/** Saves successful queries that `keep` accepts, a moment after each change. Returns the unsubscribe. */
export function persistQueries(qc: QueryClient, userId: string, keep: (key: QueryKey) => boolean): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const save = () => {
    const entries = qc.getQueryCache().getAll()
      .filter((q) => q.state.status === "success" && q.state.data !== undefined && keep(q.queryKey))
      .map((q) => ({ key: q.queryKey, data: q.state.data, updatedAt: q.state.dataUpdatedAt }));
    write(PREFIX + userId, packQueries(entries, Date.now()));
  };
  const unsub = qc.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success" || !keep(event.query.queryKey)) return;
    clearTimeout(timer);
    timer = setTimeout(save, 400);
  });
  return () => { clearTimeout(timer); unsub(); };
}

/** The last signed-in user on this device, for opening saved data while the session cannot be refreshed offline. */
export function rememberUser(user: { id: string; email: string } | null) {
  if (user) write(LAST_USER, JSON.stringify(user));
}
export function lastUser(): { id: string; email: string } | null {
  try {
    const u = JSON.parse(read(LAST_USER) ?? "null") as { id?: unknown; email?: unknown } | null;
    return u && typeof u.id === "string" && typeof u.email === "string" ? { id: u.id, email: u.email } : null;
  } catch {
    return null;
  }
}

/** Removes every saved copy on this device (sign-out). */
export function clearPersistedQueries() {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && (k.startsWith(PREFIX) || k === LAST_USER)) localStorage.removeItem(k);
    }
  } catch { /* nothing saved */ }
}

/** Network failures read as one plain line. */
export function isOfflineError(message: string | undefined, online = typeof navigator === "undefined" ? true : navigator.onLine): boolean {
  return !online || /Failed to fetch|NetworkError|Load failed|network request failed|fetch failed/i.test(message ?? "");
}
export const OFFLINE_TEXT = "Offline: try again when connected";
