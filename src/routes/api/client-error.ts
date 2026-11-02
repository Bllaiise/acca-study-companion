import { createFileRoute } from "@tanstack/react-router";
import { MAX_REPORT_BYTES, parseReport } from "@/lib/error-alerts";

/** Reads at most `limit` bytes; null when the body is larger. */
async function readCapped(request: Request, limit: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { all.set(c, at); at += c.byteLength; }
  return new TextDecoder().decode(all);
}

/**
 * Browser error reports (sign-in pages included, so no session is required). At most 4 KB of JSON.
 * The user id comes only from a verified bearer token. A report with "test": true is stored but never pushed.
 */
export const Route = createFileRoute("/api/client-error")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const tooLarge = () => new Response("Payload too large", { status: 413 });
        if (Number(request.headers.get("content-length") ?? 0) > MAX_REPORT_BYTES) return tooLarge();
        const text = await readCapped(request, MAX_REPORT_BYTES);
        if (text === null) return tooLarge();
        let body: unknown;
        try { body = JSON.parse(text); } catch { return new Response("Bad request", { status: 400 }); }
        const report = parseReport(body);
        if (!report) return new Response(null, { status: 204 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { recordError, verifiedUserId } = await import("@/lib/error-log.server");
        const userId = await verifiedUserId(supabaseAdmin, request);
        const result = await recordError(supabaseAdmin, report, { source: "client", userId, push: true });
        return Response.json({ stored: result.stored }, { status: 202, headers: { "cache-control": "no-store" } });
      },
    },
  },
});
