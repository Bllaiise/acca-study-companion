// Server only: the ATX and AA progress links (aggregate counts, no personal content). Not in the client bundle.
import { fetchLinked, type Sources } from "./linked-progress";

type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];

export const LINKED_SOURCES: Sources = {
  ATX: "https://atx-study-bsb.lovable.app/api/progress/80e6ee035f76e1b31750b3518db04408",
  AA: "https://aa-study-bsb.lovable.app/api/progress/29dc7107d8f468fdd8e4481c8308a072",
};

/** Fetch both apps and upsert what came back. Returns the problems, if any. */
export async function refreshLinkedProgress(
  admin: Admin,
  sources: Sources = LINKED_SOURCES,
  fetchImpl: typeof fetch = fetch,
) {
  const { rows, problems } = await fetchLinked(sources, fetchImpl);
  if (rows.length) {
    const now = new Date().toISOString();
    const { error } = await admin.from("linked_progress").upsert(
      rows.map((r) => ({
        exam_code: r.exam_code,
        data: JSON.parse(JSON.stringify(r.data)),
        fetched_at: now,
      })),
      { onConflict: "exam_code" },
    );
    if (error) problems.push("Linked progress (save)");
  }
  return { updated: rows.map((r) => r.exam_code), problems };
}
