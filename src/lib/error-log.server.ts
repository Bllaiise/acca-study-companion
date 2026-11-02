// Server side of error alerts: store in error_log (counting repeats) and push under the rate limits.
import { alertText, describeThrown, cleanMessage, cleanStack, errorHash, isNoise, shouldPush, PUSHES_PER_DAY, type ErrorReport } from "./error-alerts";
import { APP_LABEL, notifyErrorAlert } from "./error-notify.server";

type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];

/** User id only from a verified bearer token; anything in the body is ignored. */
export async function verifiedUserId(admin: Admin, request: Request): Promise<string | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = /^Bearer\s+(\S+)$/i.exec(header)?.[1];
  if (!token) return null;
  try {
    const { data } = await admin.auth.getUser(token);
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

/** Records one error; pushes only client errors, at most once per message per 6 hours and 10 a day. */
export async function recordError(
  admin: Admin,
  report: ErrorReport,
  opts: { source: "client" | "server"; userId: string | null; push: boolean },
): Promise<{ stored: boolean; pushed: boolean }> {
  const hash = await errorHash(opts.source, report.message, report.test === true);
  const { data, error } = await admin.rpc("error_log_record", {
    _hash: hash,
    _source: opts.source,
    _message: report.message,
    _stack: report.stack,
    _route: report.route,
    _app_version: report.version,
    _agent: report.agent,
    _is_test: report.test === true,
    ...(opts.userId ? { _user_id: opts.userId } : {}),
  });
  const row = Array.isArray(data) ? data[0] : null;
  if (error || !row) return { stored: false, pushed: false };
  if (!opts.push || report.test || !shouldPush({ lastPushedAt: row.last_pushed_at, pushesToday: row.pushes_today }, new Date())) {
    return { stored: true, pushed: false };
  }
  // Claim the push atomically, so two reports at once cannot both push.
  const { data: claimed } = await admin.rpc("error_log_claim_push", { _id: row.id, _max_per_day: PUSHES_PER_DAY, ...(row.last_pushed_at ? { _seen: row.last_pushed_at } : {}) });
  if (!claimed) return { stored: true, pushed: false };
  const { title, body } = alertText(APP_LABEL, report);
  const sent = await notifyErrorAlert(admin, { title, body, url: "/settings" }).catch(() => 0);
  return { stored: true, pushed: sent > 0 };
}

/** Unexpected server function errors: logged (never pushed). Expected refusals are skipped. */
export async function logServerError(error: unknown, fnName: string): Promise<void> {
  const { message, stack } = describeThrown(error);
  const status = (error as { status?: unknown; statusCode?: unknown } | null);
  const code = Number(status?.status ?? status?.statusCode ?? 0);
  if ((code >= 400 && code < 500) || isNoise(message, stack) || isExpectedRefusal(error, message)) return;
  const clean = cleanMessage(message);
  if (!clean) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await recordError(
    supabaseAdmin,
    { message: clean, stack: cleanStack(stack), route: `fn:${fnName.replace(/[^\w.-]/g, "").slice(0, 80)}`, version: "", agent: "Server" },
    { source: "server", userId: null, push: false },
  );
}

function isExpectedRefusal(error: unknown, message: string): boolean {
  const name = (error as { name?: unknown } | null)?.name;
  if (name === "ZodError" || name === "ValidationError") return true;
  return /^(?:unauthori[sz]ed|forbidden|not (?:signed|logged) in|not allowed|sign in|no session|invalid (?:input|request))\b/i.test(message.trim());
}
