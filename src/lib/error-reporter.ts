// Browser side of error alerts: window errors, unhandled rejections and the router's error boundary
// post a cleaned report to /api/client-error. Never throws, never reports itself.
import { buildReport, type ErrorReport } from "./error-alerts";

const sent = new Set<string>();
let installed = false;
let busy = false;

/** Bundle hash of the running build (e.g. "index-BxYz12ab"), so a report names the version. */
function appVersion(): string {
  try {
    const file = new URL(import.meta.url).pathname.split("/").pop() ?? "";
    return /^[\w-]+\.js$/.test(file) && !import.meta.env.DEV ? file.replace(/\.js$/, "") : "dev";
  } catch {
    return "";
  }
}

/** Only the published app reports: not dev, not the Lovable editor preview. */
function reportingHost(): boolean {
  const host = window.location.hostname;
  return !import.meta.env.DEV && host !== "localhost" && !host.startsWith("id-preview--") && !host.endsWith(".lovableproject.com");
}

async function bearer(): Promise<Record<string, string>> {
  try {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export function reportClientError(error: unknown): void {
  if (typeof window === "undefined" || busy) return;
  busy = true;
  try {
    if (!reportingHost() || navigator.onLine === false) return;
    const report: ErrorReport | null = buildReport(error, { path: window.location.pathname, ua: navigator.userAgent, version: appVersion() });
    if (!report) return;
    const key = `${report.message}|${report.route}`;
    if (sent.has(key) || sent.size >= 10) return; // once per page load, at most 10 different errors
    sent.add(key);
    void bearer()
      .then((auth) => fetch("/api/client-error", { method: "POST", headers: { "content-type": "application/json", ...auth }, body: JSON.stringify(report), keepalive: true }))
      .catch(() => {});
  } catch {
    /* reporting must never break the page */
  } finally {
    busy = false;
  }
}

/** Window error and unhandled rejection listeners (once). */
export function installErrorAlerts(): void {
  if (typeof window === "undefined" || installed) return;
  installed = true;
  window.addEventListener("error", (event) => {
    if (event.filename && /^(?:chrome|moz|safari(?:-web)?)-extension:/i.test(event.filename)) return;
    reportClientError(event.error ?? event.message);
  });
  window.addEventListener("unhandledrejection", (event) => reportClientError(event.reason));
}
