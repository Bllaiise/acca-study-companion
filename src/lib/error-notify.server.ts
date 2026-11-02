// Error alerts go to the owner's phones (the app has one user).
type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];

export const APP_LABEL = "ACCA";

export async function notifyErrorAlert(admin: Admin, message: { title: string; body: string; url: string }): Promise<number> {
  const { data: seed } = await admin.rpc("vapid_seed");
  if (!seed) return 0;
  const { pushToUser } = await import("./push.server");
  return pushToUser(admin, seed, null, message);
}
