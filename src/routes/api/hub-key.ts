import { createFileRoute } from "@tanstack/react-router";

const APP = "acca";

/**
 * Public half of this app's Hub signing key, for Household Money to verify the daily summary.
 * Public on purpose (a public key is not secret). The key pair is made once, on first use; the private half stays in the vault.
 */
export const Route = createFileRoute("/api/hub-key")({
  server: {
    handlers: {
      GET: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { hubKey } = await import("@/lib/hub.server");
        const { publicJwk } = await import("@/lib/hub");
        const key = await hubKey(supabaseAdmin, true).catch(() => null);
        if (!key) return new Response("Not available", { status: 503 });
        return Response.json({ app: APP, public_jwk: publicJwk(key) }, { headers: { "cache-control": "public, max-age=3600" } });
      },
    },
  },
});
