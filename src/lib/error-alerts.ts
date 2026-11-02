// Error alerts: pure rules shared by the browser reporter and the /api/client-error route.
// Nothing here may carry form values, emails, amounts, tokens or URLs with query strings.

export const MAX_REPORT_BYTES = 4096;
export const MESSAGE_LIMIT = 300;
export const STACK_FRAMES = 5;
export const PUSH_GAP_MS = 6 * 3600_000;
export const PUSHES_PER_DAY = 10;

export interface ErrorReport {
  message: string;
  stack: string;
  route: string;
  version: string;
  agent: string;
  test?: boolean;
}

const EXTENSION = /\b(?:chrome|moz|safari(?:-web)?|ms-browser)-extension:\/\//i;
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const IS_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Secrets and personal details: tokens, emails, query strings, ids. Safe for stack frames too. */
function scrubSecrets(text: string): string {
  return text
    .replace(/\bBearer\s+[^\s"']+/gi, "Bearer [token]")
    .replace(/\beyJ[\w-]{4,}\.[\w-]{4,}(?:\.[\w-]*)?/g, "[token]")
    .replace(/[\w.+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[a-z]{2,}\b/gi, "[email]")
    .replace(/((?:[a-z][\w+.-]*:\/\/|\/)[^\s?#"'()]*)[?#][^\s"'()]*?(?=:\d+:\d+(?:[\s)]|$)|[\s"'()]|$)/gi, "$1")
    .replace(/\b[\w-]*(?:token|secret|key|password|code)=[^\s&"']+/gi, "[param]")
    .replace(UUID, "[id]")
    .replace(/\b[A-Za-z0-9+_-]{32,}={0,2}/g, "[token]");
}

/** Removes anything personal or secret from error text, including amounts and quoted values. */
export function scrub(text: string): string {
  return scrubSecrets(text)
    .replace(/(?:GH₵|GHS|GBP|USD|EUR|[£$€₵])\s?-?\d[\d,]*(?:\.\d+)?/gi, "[amount]")
    .replace(/-?\d[\d,]*\.\d+/g, "[n]")
    .replace(/\b\d{1,3}(?:,\d{3})+\b/g, "[n]")
    .replace(/\b\d{4,}\b/g, "[n]")
    .replace(/(=\s*)\(([^)]*)\)/g, "$1([value])")
    .replace(/"[^"\n]{1,200}"/g, '"[value]"');
}

/** First line of the message, scrubbed, at most 300 characters. */
export function cleanMessage(message: string): string {
  const firstLine = message.split("\n").find((l) => l.trim()) ?? "";
  return scrub(firstLine.trim()).slice(0, MESSAGE_LIMIT);
}

/** Top five stack frames: no origin, no query strings, nothing personal. */
export function cleanStack(stack: string): string {
  return stack
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => /^at\s|@|:\d+:\d+\)?$/.test(l) && !/^\w*Error\b.*:/.test(l))
    .slice(0, STACK_FRAMES)
    .map((l) => scrubSecrets(l.replace(/https?:\/\/[^/\s)]+/g, "")).slice(0, 200))
    .join("\n");
}

/** Path without query or hash; ids become ":id" so one fault on many records reads as one route. */
export function cleanRoute(path: string): string {
  const bare = (path.split(/[?#]/)[0] ?? "/").replace(/^https?:\/\/[^/]+/i, "") || "/";
  return bare
    .split("/")
    .map((seg) => (IS_UUID.test(seg) || /^\d{2,}$/.test(seg) || /^[A-Za-z0-9_-]{24,}$/.test(seg) ? ":id" : seg))
    .join("/")
    .slice(0, 120);
}

/** Browser family only, never the full user agent. */
export function agentFamily(ua: string): string {
  const os = /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux|CrOS/.test(ua) ? "Linux" : "Other";
  const browser = /SamsungBrowser/.test(ua) ? "Samsung" : /Edg(?:e|A|iOS)?\//.test(ua) ? "Edge" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /CriOS|Chrome|Chromium/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Other";
  return `${browser} ${os}`;
}

/** Errors nobody can act on: layout loops, cancelled or offline requests, browser extensions. */
export function isNoise(message: string, stack = ""): boolean {
  if (EXTENSION.test(stack) || EXTENSION.test(message)) return true;
  return [
    /ResizeObserver loop/i,
    /AbortError|\baborted\b|signal is aborted|The operation was aborted|\bcancell?ed\b/i,
    /Failed to fetch|NetworkError|Network ?request failed|Load failed|net::ERR_|ERR_INTERNET_DISCONNECTED|ERR_NETWORK|\boffline\b|Importing a module script failed|Failed to fetch dynamically imported module/i,
    /^Script error\.?$/i,
  ].some((re) => re.test(message.trim()));
}

/** Text of anything thrown: Errors, Responses, Supabase-style objects, strings. */
export function describeThrown(error: unknown): { message: string; stack: string } {
  if (error instanceof Error) return { message: `${error.name && error.name !== "Error" ? `${error.name}: ` : ""}${error.message}`, stack: error.stack ?? "" };
  if (typeof Response !== "undefined" && error instanceof Response) return { message: `Response ${error.status}`, stack: "" };
  if (typeof error === "string") return { message: error, stack: "" };
  const m = (error as { message?: unknown } | null)?.message;
  return { message: typeof m === "string" && m ? m : "Unknown error", stack: "" };
}

/** Builds a safe report, or null for noise. */
export function buildReport(error: unknown, ctx: { path: string; ua: string; version: string }): ErrorReport | null {
  const { message, stack } = describeThrown(error);
  if (isNoise(message, stack)) return null;
  const clean = cleanMessage(message);
  if (!clean) return null;
  return { message: clean, stack: cleanStack(stack), route: cleanRoute(ctx.path), version: scrub(ctx.version).slice(0, 40), agent: agentFamily(ctx.ua) };
}

/** Server side: accepts only the known fields and re-applies every rule (the browser is never trusted). */
export function parseReport(body: unknown): ErrorReport | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  const rawMessage = str(b["message"], 1000);
  const rawStack = str(b["stack"], 2000);
  if (!rawMessage.trim() || isNoise(rawMessage, rawStack)) return null;
  const agent = str(b["agent"], 40);
  return {
    message: cleanMessage(rawMessage),
    stack: cleanStack(rawStack),
    route: cleanRoute(str(b["route"], 300) || "/"),
    version: scrub(str(b["version"], 40)).replace(/[^\w.:-]/g, "").slice(0, 40),
    agent: /^[A-Za-z]+ [A-Za-z]+$/.test(agent) ? agent : "Other",
    ...(b["test"] === true ? { test: true } : {}),
  };
}

/** Push at most once per message every 6 hours, and at most 10 times a day per app. */
export function shouldPush(row: { lastPushedAt: string | null; pushesToday: number }, now: Date): boolean {
  if (row.pushesToday >= PUSHES_PER_DAY) return false;
  if (!row.lastPushedAt) return true;
  return now.getTime() - Date.parse(row.lastPushedAt) >= PUSH_GAP_MS;
}

/** Same message, same row: SHA-256 of source and cleaned message. */
export async function errorHash(source: "client" | "server", message: string, test = false): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${test ? "test:" : ""}${source}\n${message}`));
  return Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, "0")).join("");
}

/** "<App> error" / "<short message> on <route>". */
export function alertText(app: string, report: Pick<ErrorReport, "message" | "route">): { title: string; body: string } {
  const short = report.message.length > 90 ? `${report.message.slice(0, 89)}…` : report.message;
  return { title: `${app} error`, body: `${short} on ${report.route}` };
}
