// Server only: the ATX and AA progress links (aggregate counts, no personal content). Not in the client bundle.
import { fetchLinked, trackedSessions, type Sources } from "./linked-progress";

/** Tracked days come back for the last 60 days; stored tracked sessions in that window are replaced. */
const TRACKED_WINDOW_DAYS = 58;

type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];

export const LINKED_SOURCES: Sources = {
  ATX: "https://atx-study-bsb.lovable.app/api/progress/80e6ee035f76e1b31750b3518db04408",
  AA: "https://aa-study-bsb.lovable.app/api/progress/29dc7107d8f468fdd8e4481c8308a072",
};

/** The links are Blaise's own progress, so tracked time goes only to his exams. */
export const LINKED_OWNER = "f95b4b90-8cbb-4c2f-a400-6ec3583653b8";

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
    // Study time each app tracked becomes study sessions, replacing the tracked ones in the window.
    const from = new Date(Date.now() - TRACKED_WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
    for (const r of rows) {
      if (!r.data.days) continue;
      const { data: exams } = await admin
        .from("exams")
        .select("id, user_id, code")
        .eq("code", r.exam_code)
        .eq("user_id", LINKED_OWNER);
      for (const exam of exams ?? []) {
        const del = await admin
          .from("study_sessions")
          .delete()
          .eq("exam_id", exam.id)
          .eq("source", "tracked")
          .gte("studied_on", from);
        if (del.error) {
          problems.push(`${r.exam_code} tracked time (save)`);
          continue;
        }
        const add = trackedSessions(r.data.days, exam, from);
        if (add.length) {
          const ins = await admin.from("study_sessions").insert(add);
          if (ins.error) problems.push(`${r.exam_code} tracked time (save)`);
        }
      }
    }
  }
  return { updated: rows.map((r) => r.exam_code), problems };
}
