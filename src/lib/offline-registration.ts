// Only this module registers the service worker. The generated /sw.js caches the app shell and imports the
// unchanged /push-sw.js, so phone notifications keep working (one worker at "/").
export const PAGES_CACHE = "acca-pages-v1";
export const ASSETS_CACHE = "acca-assets-v1";

/** Built files this page has already loaded (hashed /assets/ names only), to keep for offline use. */
export function loadedAssets(urls: string[], origin: string): string[] {
  return [...new Set(urls.filter((u) => {
    try { const x = new URL(u); return x.origin === origin && /^\/assets\/.+[-.][a-zA-Z0-9_-]{8,}\.(js|css|woff2|png)$/.test(x.pathname); } catch { return false; }
  }))];
}

export function offlineRegistrationAllowed(hostname: string, production: boolean, framed: boolean, disabled: boolean) {
  const host = hostname.toLowerCase();
  const lovableDomain = /\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host);
  const label = host.split(".")[0] ?? "";
  const preview = lovableDomain && (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(label) || /^project--.+-dev$/.test(label));
  return production && !framed && !disabled && !preview &&
    !/(^|\.)(lovableproject\.com|lovableproject-dev\.com|beta\.lovable\.dev)$/.test(host);
}

/** Registers /sw.js in the published app; elsewhere removes it. Returns the registration, or undefined when not allowed. */
export async function registerOfflineShell(): Promise<ServiceWorkerRegistration | undefined> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return undefined;
  const allowed = offlineRegistrationAllowed(window.location.hostname, import.meta.env.PROD, window.self !== window.top, new URLSearchParams(window.location.search).get("sw") === "off");
  if (!allowed) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.filter((r) => [r.active, r.waiting, r.installing].some((w) => w && new URL(w.scriptURL).pathname === "/sw.js")).map((r) => r.unregister()));
    return undefined;
  }
  const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  void registration.update().catch(() => {});
  // The first page loaded before the worker took control: save the signed-out HTML shell for "/" now
  // (it carries no member data: data is loaded in the browser after sign-in).
  if (navigator.onLine) {
    void fetch("/", { credentials: "omit", cache: "no-cache" }).then(async (response) => {
      if (response.ok && response.headers.get("content-type")?.includes("text/html")) await (await caches.open(PAGES_CACHE)).put("/", response);
    }).catch(() => {});
    const assets = loadedAssets(performance.getEntriesByType("resource").map((e) => e.name), window.location.origin);
    void caches.open(ASSETS_CACHE).then((c) => c.addAll(assets)).catch(() => {});
  }
  return registration;
}
