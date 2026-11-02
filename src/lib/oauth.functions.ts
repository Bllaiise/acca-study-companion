import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const params = z.object({
  client_id: z.string().min(1).max(200),
  redirect_uri: z.string().min(1).max(2000),
  code_challenge: z.string().min(43).max(128),
  code_challenge_method: z.literal("S256"),
  state: z.string().max(2000).optional(),
  scope: z.string().max(200).optional(),
});
export type AuthorizeParams = z.infer<typeof params>;

/** Check the request before showing the consent screen: is the client known, and the redirect one it registered? */
export const describeAuthorization = createServerFn({ method: "POST" })
  .inputValidator((v) => params.parse(v))
  .handler(
    async ({
      data,
    }): Promise<
      { ok: true; clientName: string; redirectHost: string } | { ok: false; error: string }
    > => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { getClient } = await import("./oauth.server");
      const { redirectMatches } = await import("./oauth");
      const client = await getClient(supabaseAdmin, data.client_id);
      if (!client)
        return { ok: false, error: "Unknown app. Start the connection again from Claude." };
      if (!redirectMatches(client.redirect_uris, data.redirect_uri))
        return { ok: false, error: "This sign-in link is not valid." };
      return {
        ok: true,
        clientName: client.client_name ?? "An app",
        redirectHost: new URL(data.redirect_uri).host,
      };
    },
  );

/** The owner said Allow: make a one-time code and send them back to Claude. */
export const approveAuthorization = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v) => params.parse(v))
  .handler(async ({ data, context }): Promise<{ redirect: string } | { error: string }> => {
    const { data: owner } = await context.supabase.rpc("is_owner");
    if (!owner) return { error: "Not allowed." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getClient, createCode } = await import("./oauth.server");
    const { redirectMatches, APP_URL, SCOPE } = await import("./oauth");
    const client = await getClient(supabaseAdmin, data.client_id);
    if (!client || !redirectMatches(client.redirect_uris, data.redirect_uri))
      return { error: "This sign-in link is not valid." };
    const code = await createCode(supabaseAdmin, {
      clientId: data.client_id,
      userId: context.userId,
      redirectUri: data.redirect_uri,
      challenge: data.code_challenge,
      scope: data.scope ?? SCOPE,
    });
    const url = new URL(data.redirect_uri);
    url.searchParams.set("code", code);
    if (data.state) url.searchParams.set("state", data.state);
    url.searchParams.set("iss", APP_URL);
    return { redirect: url.toString() };
  });
