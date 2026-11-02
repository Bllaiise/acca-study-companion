import { createFileRoute } from "@tanstack/react-router";
import { oauthError, redirectUriAllowed } from "@/lib/oauth";

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

/** Dynamic Client Registration (RFC 7591) for public clients such as Claude. */
export const Route = createFileRoute("/api/oauth/register")({
  server: {
    handlers: {
      OPTIONS: () => new Response(null, { status: 204, headers: cors }),
      POST: async ({ request }) => {
        let body: Record<string, unknown>;
        try {
          body = (await request.json()) as Record<string, unknown>;
        } catch {
          return oauthError("invalid_client_metadata", "Body must be JSON");
        }
        const uris = Array.isArray(body["redirect_uris"])
          ? body["redirect_uris"].filter((u): u is string => typeof u === "string")
          : [];
        if (uris.length === 0 || uris.length > 10 || !uris.every(redirectUriAllowed))
          return oauthError("invalid_redirect_uri", "Give 1 to 10 https or loopback redirect URIs");
        const name =
          typeof body["client_name"] === "string" ? body["client_name"].slice(0, 100) : null;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { registerClient } = await import("@/lib/oauth.server");
        const clientId = await registerClient(supabaseAdmin, name, uris);
        return Response.json(
          {
            client_id: clientId,
            client_id_issued_at: Math.floor(Date.now() / 1000),
            client_name: name,
            redirect_uris: uris,
            grant_types: ["authorization_code", "refresh_token"],
            response_types: ["code"],
            token_endpoint_auth_method: "none",
          },
          { status: 201, headers: { ...cors, "cache-control": "no-store" } },
        );
      },
    },
  },
});
