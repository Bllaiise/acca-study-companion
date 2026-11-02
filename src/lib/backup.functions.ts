import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Back up now: writes (or refreshes) this month's file. */
export const backupNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertOwner } = await import("./owner.server");
    await assertOwner(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { monthlyBackup } = await import("./backup.server");
    const { ukTodayISO } = await import("./acca");
    return { result: await monthlyBackup(supabaseAdmin, ukTodayISO(), true) };
  });
