// Server only: fetches ATX and AA progress (aggregate counts, no personal content). Not in the client bundle.
import { fetchLinked, trackedSessions, type Sources } from "./linked-progress";

/** Tracked days come back for the last 60 days; stored tracked sessions in that window are replaced. */
const TRACKED_WINDOW_DAYS = 58;

type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];

/** The links hold secret tokens, so they live in the vault (`acca_linked_sources`, JSON), read by a service-role-only function. */
export async function linkedSources(admin: Admin): Promise<Sources> {
  const { data, error } = await admin.rpc("linked_sources");
  if (error || typeof data !== "string" || !data) return {};
  try {
    const parsed: unknown = JSON.parse(data);
    if (!parsed || typeof parsed !== "object") return {};
    const out: Sources = {};
    for (const code of ["ATX", "AA"] as const) {
      const url = (parsed as Record<string, unknown>)[code];
      if (typeof url === "string" && url.startsWith("https://")) out[code] = url;
    }
    return out;
  } catch {
    return {};
  }
}

/** The links are Blaise's own progress, so tracked time goes only to his exams. */
export const LINKED_OWNER = "f95b4b90-8cbb-4c2f-a400-6ec3583653b8";

/** Fetch both apps and upsert what came back. Returns the problems, if any. */
export async function refreshLinkedProgress(
  admin: Admin,
  sources?: Sources,
  fetchImpl: typeof fetch = fetch,
) {
  const src = sources ?? (await linkedSources(admin));
  if (!src.ATX && !src.AA)
    return { updated: [] as string[], problems: ["Linked progress (links missing)"] };
  const { rows, problems } = await fetchLinked(src, fetchImpl);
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
