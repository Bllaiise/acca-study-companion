import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { linkedProgressQuery } from "@/lib/queries";
import {
  LINKED_CODES,
  hoursMinutes,
  parseLinkedProgress,
  scorePercent,
  type LinkedCode,
} from "@/lib/linked-progress";
import { refreshLinked } from "@/lib/linked-progress.functions";

const ukDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Europe/London",
  });

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold">{value}</p>
    </div>
  );
}

/** Progress from the ATX and AA study apps. codes: which apps to show. */
export function LinkedProgress({ codes = [...LINKED_CODES] }: { codes?: LinkedCode[] }) {
  const qc = useQueryClient();
  const q = useQuery(linkedProgressQuery);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    setBusy(true);
    try {
      const r = await refreshLinked();
      await qc.invalidateQueries({ queryKey: ["linked-progress"] });
      if (r.problems.length) toast.error(`Not updated: ${r.problems.join(", ")}`);
      else toast.success("Updated");
    } catch {
      toast.error("Could not refresh.");
    }
    setBusy(false);
  }

  const rows = codes.map((code) => {
    const row = q.data?.find((r) => r.exam_code === code);
    return { code, row, data: row ? parseLinkedProgress(row.data) : null };
  });

  return (
    <section className="rounded-lg border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {codes.length === 1 ? `${codes[0]} study app` : "Study apps"}
        </p>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void refresh()}>
          {busy ? "Refreshing" : "Refresh"}
        </Button>
      </div>
      <div className="mt-3 divide-y">
        {rows.map(({ code, row, data }) => (
          <div key={code} className="py-3 first:pt-0 last:pb-0">
            {codes.length > 1 && <p className="mb-2 font-medium">{code}</p>}
            {!data ? (
              <p className="text-sm text-muted-foreground">No data yet.</p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
                  <Stat
                    label="Chapters complete"
                    value={`${data.chapters.complete} of ${data.chapters.total}`}
                  />
                  <Stat
                    label="Lessons read"
                    value={`${data.lessons.read} of ${data.lessons.total}`}
                  />
                  <Stat
                    label={`Question average (${data.questions.attempted})`}
                    value={
                      scorePercent(data.questions.avgScore) == null
                        ? "None"
                        : `${scorePercent(data.questions.avgScore)}%`
                    }
                  />
                  <Stat
                    label="Cards reviewed, 30 days"
                    value={`${data.cards.reviewed30d} of ${data.cards.total}`}
                  />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Updated {ukDate(row!.fetched_at)}
                  {data.minutesLast7d != null
                    ? ` · ${hoursMinutes(data.minutesLast7d)} studied in last 7 days`
                    : ""}
                </p>
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
