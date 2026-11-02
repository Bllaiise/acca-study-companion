import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isPushEndpoint } from "./push-rules";

async function seed() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.rpc("vapid_seed");
  if (!data) throw new Error("Phone notifications are not set up yet.");
  return data;
}

export const phonePublicKey = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertOwner } = await import("./owner.server");
    await assertOwner(context);
    const { vapidKeys } = await import("./push.server");
    return (await vapidKeys(await seed())).publicKey;
  });

export const savePhone = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v) =>
    z
      .object({
        endpoint: z.string().max(2048).refine(isPushEndpoint),
        keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(10).max(200) }),
      })
      .parse(v),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("push_subscriptions")
      .upsert({ ...data, user_id: context.userId }, { onConflict: "endpoint" });
    if (error) throw new Error("Could not save notifications for this phone.");
    return true;
  });

/** Send a test notification to the caller's phones. */
export const testPhone = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertOwner } = await import("./owner.server");
    await assertOwner(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { pushToUser } = await import("./push.server");
    const n = await pushToUser(supabaseAdmin, await seed(), context.userId, {
      title: "ACCA Companion",
      body: "Notifications are working on this phone.",
      url: "/",
    });
    return { sent: n };
  });
