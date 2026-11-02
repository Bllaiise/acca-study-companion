import { createFileRoute } from "@tanstack/react-router";
import { ACCESS_SECONDS, SCOPE, oauthError, pkceMatches } from "@/lib/oauth";

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

/** Token endpoint: authorization_code (with PKCE) and refresh_token (rotating). Form-encoded, as RFC 6749 says. */
export const Route = createFileRoute("/api/oauth/token")({
  server: {
    handlers: {
      OPTIONS: () => new Response(null, { status: 204, headers: cors }),
      POST: async ({ request }) => {
        const type = request.headers.get("content-type") ?? "";
        const raw = await request.text();
        let p: URLSearchParams;
        try {
          p = type.includes("application/json")
            ? new URLSearchParams(Object.entries(JSON.parse(raw || "{}") as Record<string, string>))
            : new URLSearchParams(raw);
        } catch {
          return oauthError("invalid_request", "Body could not be read");
        }
        const clientId = p.get("client_id") ?? "";
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const o = await import("@/lib/oauth.server");
        const send = (t: { access: string; refresh: string; scope: string | null }) =>
          Response.json(
            {
              access_token: t.access,
              token_type: "Bearer",
              expires_in: ACCESS_SECONDS,
              refresh_token: t.refresh,
              scope: t.scope ?? SCOPE,
            },
            { headers: { ...cors, "cache-control": "no-store", pragma: "no-cache" } },
          );

        if (p.get("grant_type") === "authorization_code") {
          const code = p.get("code"),
            verifier = p.get("code_verifier"),
            redirect = p.get("redirect_uri");
          if (!code || !verifier || !redirect)
            return oauthError(
              "invalid_request",
              "code, code_verifier and redirect_uri are required",
            );
          const row = await o.takeCode(supabaseAdmin, code);
          if (!row || row.client_id !== clientId || redirect !== row.redirect_uri)
            return oauthError("invalid_grant", "Code is invalid, used or expired");
          if (!(await pkceMatches(verifier, row.code_challenge)))
            return oauthError("invalid_grant", "PKCE check failed");
          return send(
            await o.issueTokens(supabaseAdmin, { clientId, userId: row.user_id, scope: row.scope }),
          );
        }
        if (p.get("grant_type") === "refresh_token") {
          const refresh = p.get("refresh_token");
          if (!refresh) return oauthError("invalid_request", "refresh_token is required");
          const t = await o.rotate(supabaseAdmin, refresh, clientId);
          return t
            ? send(t)
            : oauthError("invalid_grant", "Refresh token is invalid, revoked or expired");
        }
        return oauthError("unsupported_grant_type", "Use authorization_code or refresh_token");
      },
    },
  },
});
