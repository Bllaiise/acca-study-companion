// Server functions run only for the owner (the one account this app allows).
type Ctx = { supabase: { rpc: (fn: "is_owner") => PromiseLike<{ data: boolean | null }> } };

export async function assertOwner(context: Ctx) {
  const { data } = await context.supabase.rpc("is_owner");
  if (!data) throw new Error("Not allowed.");
}
