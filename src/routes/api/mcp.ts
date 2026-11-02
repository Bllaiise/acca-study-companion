import { createFileRoute } from "@tanstack/react-router";
import { APP_URL, SCOPE } from "@/lib/oauth";

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, GET, DELETE, OPTIONS",
  "access-control-allow-headers":
    "authorization, content-type, mcp-protocol-version, mcp-session-id",
  "access-control-expose-headers": "www-authenticate",
};
const unauthorized = (error?: string) =>
  new Response(JSON.stringify({ error: error ?? "unauthorized" }), {
    status: 401,
    headers: {
      ...cors,
      "content-type": "application/json",
      "www-authenticate": `Bearer resource_metadata="${APP_URL}/.well-known/oauth-protected-resource", scope="${SCOPE}"${error ? `, error="${error}"` : ""}`,
    },
  });

/** The Claude connector (MCP over Streamable HTTP, JSON responses). Each call acts for the owner who connected. */
export const Route = createFileRoute("/api/mcp")({
  server: {
    handlers: {
      OPTIONS: () => new Response(null, { status: 204, headers: cors }),
      GET: () => new Response("Use POST", { status: 405, headers: { ...cors, allow: "POST" } }),
      DELETE: () => new Response(null, { status: 405, headers: { ...cors, allow: "POST" } }),
      POST: async ({ request }) => {
        const token = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
        if (!token) return unauthorized();
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { verifyAccess, isOwnerUser } = await import("@/lib/oauth.server");
        const who = await verifyAccess(supabaseAdmin, token);
        if (!who || !(await isOwnerUser(supabaseAdmin, who.userId)))
          return unauthorized("invalid_token");
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          body = null;
        }
        const { handleMcp } = await import("@/lib/mcp");
        const { accaTools, ACCA_INFO } = await import("@/lib/mcp-tools.server");
        const { ukTodayISO } = await import("@/lib/acca");
        const out = await handleMcp(
          body,
          accaTools,
          { admin: supabaseAdmin, tokenId: who.tokenId, userId: who.userId, today: ukTodayISO() },
          ACCA_INFO,
        );
        if (out == null) return new Response(null, { status: 202, headers: cors });
        return Response.json(out, { headers: cors });
      },
    },
  },
});
