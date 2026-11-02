import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Refresh ATX and AA progress now. */
export const refreshLinked = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertOwner } = await import("./owner.server");
    await assertOwner(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { refreshLinkedProgress } = await import("./linked-progress.server");
    return refreshLinkedProgress(supabaseAdmin);
  });
