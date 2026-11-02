import { createFileRoute } from "@tanstack/react-router";

/**
 * Daily job (pg_cron, 08:00 UTC): refreshes ATX and AA progress, sends exam reminders (7 days and 1 day before),
 * writes the monthly backup, clears old connector rows, and records the run in job_runs.
 * The caller proves itself with a secret kept in the database vault.
 */
export const Route = createFileRoute("/api/reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: allowed } = await supabaseAdmin.rpc("check_cron_secret", {
          _secret: request.headers.get("x-cron-secret") ?? "",
        });
        if (!allowed) return new Response("Forbidden", { status: 403 });

        const problems: string[] = [];
        const summary: Record<string, unknown> = {};
        let seed: string | null = null;
        const fail = (label: string, e: unknown) => {
          problems.push(label);
          summary[label] = e instanceof Error ? e.message.slice(0, 120) : "error";
        };

        try {
          const { ukTodayISO } = await import("@/lib/acca");
          const today = ukTodayISO();
          summary["today"] = today;

          const { data: s } = await supabaseAdmin.rpc("vapid_seed");
          seed = s ?? null;
          if (!seed) problems.push("Push key missing");

          try {
            const { refreshLinkedProgress } = await import("@/lib/linked-progress.server");
            const r = await refreshLinkedProgress(supabaseAdmin);
            summary["linked"] = r.updated;
            problems.push(...r.problems);
          } catch (e) {
            fail("Linked progress", e);
          }

          try {
            const { remindersDue, reminderText } = await import("@/lib/exam-reminders");
            const { pushToUser } = await import("@/lib/push.server");
            const [{ data: exams, error: exErr }, { data: log, error: logErr }] = await Promise.all(
              [
                supabaseAdmin
                  .from("exams")
                  .select("id,code,name,status,exam_date,user_id")
                  .eq("status", "booked")
                  .not("exam_date", "is", null),
                supabaseAdmin.from("exam_reminders").select("exam_id,exam_date,stage"),
              ],
            );
            if (exErr || logErr) throw new Error((exErr ?? logErr)!.message);
            const sent = new Set((log ?? []).map((l) => `${l.exam_id}:${l.exam_date}:${l.stage}`));
            let pushed = 0;
            const due = remindersDue(exams ?? [], sent, today);
            for (const r of due) {
              if (!seed) break;
              // Claim first so overlapping runs cannot both send it.
              const { error: claim } = await supabaseAdmin
                .from("exam_reminders")
                .insert({ exam_id: r.exam.id, exam_date: r.examDate, stage: r.stage });
              if (claim) continue;
              const owner = (exams ?? []).find((x) => x.id === r.exam.id)?.user_id ?? null;
              const n = await pushToUser(supabaseAdmin, seed, owner, {
                ...reminderText(r),
                url: `/exam/${r.exam.id}`,
              });
              if (n === 0)
                await supabaseAdmin
                  .from("exam_reminders")
                  .delete()
                  .eq("exam_id", r.exam.id)
                  .eq("exam_date", r.examDate)
                  .eq("stage", r.stage);
              pushed += n;
            }
            summary["reminders"] = { due: due.length, pushed };
            if (due.length && pushed === 0) problems.push("Exam reminder not delivered");
          } catch (e) {
            fail("Exam reminders", e);
          }

          try {
            const { monthlyBackup } = await import("@/lib/backup.server");
            summary["backup"] = await monthlyBackup(supabaseAdmin, today);
          } catch (e) {
            fail("Monthly backup", e);
          }

          const { error: cleanErr } = await supabaseAdmin.rpc("oauth_cleanup");
          if (cleanErr) fail("Connector clean-up", cleanErr);

          // Blaise's Today page in Household Money: a short signed summary of his own exams and study.
          try {
            const { HUB_OWNER } = await import("@/lib/hub");
            const { sendHubSummary } = await import("@/lib/hub.server");
            const { accaHubItems, weekStartISO } = await import("@/lib/acca-hub");
            const { APP_URL } = await import("@/lib/oauth");
            const { data: users, error: uErr } = await supabaseAdmin.auth.admin.listUsers({ perPage: 50 });
            if (uErr) throw new Error(uErr.message);
            const owner = users.users.find((u) => (u.email ?? "").toLowerCase() === HUB_OWNER);
            if (!owner) throw new Error("Owner not found");
            const [{ data: ex, error: e1 }, { data: ss, error: e2 }] = await Promise.all([
              supabaseAdmin.from("exams").select("code,level,status,exam_date,session_month,session_year").eq("user_id", owner.id),
              supabaseAdmin.from("study_sessions").select("studied_on,minutes").eq("user_id", owner.id).gte("studied_on", weekStartISO(today)),
            ]);
            if (e1 || e2) throw new Error((e1 ?? e2)!.message);
            summary["hub"] = (await sendHubSummary(supabaseAdmin, "acca", accaHubItems(ex ?? [], ss ?? [], today, APP_URL))).status;
          } catch (e) {
            fail("Hub summary", e);
          }
        } catch (e) {
          fail("Daily job crashed", e);
        }

        const ok = problems.length === 0;
        await supabaseAdmin
          .from("job_runs")
          .insert({ ok, problems, summary: JSON.parse(JSON.stringify(summary)) });
        if (!ok && seed) {
          try {
            const { pushToUser } = await import("@/lib/push.server");
            await pushToUser(supabaseAdmin, seed, null, {
              title: "Daily job problem",
              body: problems.join(", "),
              url: "/",
            });
          } catch {
            /* the run is already recorded */
          }
        }
        return Response.json({ ok, problems, summary });
      },
    },
  },
});
