import { useQuery } from "@tanstack/react-query";
import { jobHealthQuery } from "@/lib/queries";

/** Warns when the daily job failed, has not run for over 26 hours, or has never run. */
export function JobHealth() {
  const q = useQuery(jobHealthQuery);
  if (!q.isSuccess) return null;
  const r = q.data;
  const stale = !r || Date.now() - Date.parse(r.ran_at) > 26 * 3600_000;
  if (r && r.ok && !stale) return null;
  const text = !r
    ? "Daily job has not run"
    : stale
      ? `Daily job has not run since ${new Date(r.ran_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/London" })}`
      : `Daily job problem: ${r.problems.join(", ")}`;
  return (
    <div
      role="alert"
      className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive"
    >
      {text}
    </div>
  );
}
